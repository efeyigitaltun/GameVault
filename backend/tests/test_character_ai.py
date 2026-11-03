from account_helpers import register_and_login
import json
from types import SimpleNamespace

from fastapi import HTTPException
from fastapi.testclient import TestClient
import httpx
from pydantic import SecretStr
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import character_ai as ai
from app.character_ai_models import CharacterAiResult
from app.personal_models import Review

ORIGIN = {'Origin': 'http://127.0.0.1:5173'}
SETTINGS = SimpleNamespace(gemini_api_key=SecretStr('fake-unit-test-key'), gemini_model='gemini-3.8-flash')
RAW = {'title': 'Hikâye ve keşif', 'summary': 'Hikâyeli keşif oyunlarına daha yüksek puan vermişsin.',
       'observations': [{'title': 'Keşif ipucu', 'description': 'Bu oyunları beğenmişsin.', 'game_slugs': ['echoes-of-eden']}]}


@pytest.fixture
def ai_player(catalog, monkeypatch):
    client, engine, _ = catalog
    monkeypatch.setattr(ai, 'get_settings', lambda: SETTINGS)
    response = register_and_login(client, json={'username': 'GeminiPlayer', 'email': 'private@example.com',
        'password': 'A long Gemini testing passphrase!'}, headers=ORIGIN)
    assert response.status_code == 200
    headers = {**ORIGIN, 'X-CSRF-Token': response.json()['csrfToken']}
    for slug, rating in [('echoes-of-eden', 5), ('neon-rush', 1), ('last-signal', 3)]:
        assert client.put(f'/api/me/reviews/{slug}', json={'rating': rating, 'text': 'Private review not for Google'}, headers=headers).status_code == 200
    return client, headers, engine


def generate(client, headers):
    state = client.get('/api/me/character/ai').json()
    return client.post('/api/me/character/ai', json={'inputHash': state['inputHash']}, headers=headers)


def provider_response(raw=RAW, finish='STOP'):
    return {'candidates': [{'finishReason': finish, 'content': {'parts': [{'text': json.dumps(raw)}]}}]}


def mock_provider(monkeypatch, handler):
    monkeypatch.setattr(ai, 'gemini_client', lambda: httpx.Client(transport=httpx.MockTransport(handler)))


def test_preview_contains_all_ratings_no_identity_or_review_text(ai_player):
    client, headers, _ = ai_player
    client.put('/api/me/library/neon-rush', json={'status': 'dropped'}, headers=headers)
    response = client.get('/api/me/character/ai')
    data = response.json()
    assert response.headers['Cache-Control'] == 'no-store'
    assert data['configured'] and data['eligible'] and not data['inputTooLarge']
    assert sorted(game['rating'] for game in data['payload']['games']) == [1, 3, 5]
    assert data['payload']['games'][2]['library_status'] == 'dropped'
    for game in data['payload']['games']:
        assert set(game) == {'slug', 'title', 'rating', 'library_status', 'genres', 'theme', 'tags'}
    assert 'private@example.com' not in response.text and 'Private review' not in response.text
    assert 'fake-unit-test-key' not in response.text


def test_provider_json_is_validated_cached_private_and_updated(ai_player, monkeypatch):
    client, headers, engine = ai_player
    calls = []
    def handler(request):
        calls.append(request)
        assert request.url.host == 'generativelanguage.googleapis.com'
        assert request.url.query == b''
        assert request.headers['x-goog-api-key'] == 'fake-unit-test-key'
        body = json.loads(request.content)
        payload = json.loads(body['contents'][0]['parts'][0]['text'])
        assert sorted(game['rating'] for game in payload['games']) == [1, 3, 5]
        assert 'responseJsonSchema' in body['generationConfig']
        return httpx.Response(200, json=provider_response())
    mock_provider(monkeypatch, handler)
    result = generate(client, headers)
    assert result.status_code == 200
    assert result.json()['report']['observations'][0]['evidence'][0]['rating'] == 5
    assert not result.json()['stale']
    assert generate(client, headers).json() == result.json() and len(calls) == 1
    with TestClient(client.app) as guest:
        assert guest.get('/api/me/character/ai').status_code == 401
        response = register_and_login(guest, json={'username': 'GeminiOther', 'email': 'other@example.com',
            'password': 'Another long Gemini passphrase!'}, headers=ORIGIN)
        assert response.status_code == 200
        other = guest.get('/api/me/character/ai?userId=1').json()
        assert other['result'] is None and other['payload']['games'] == []
    client.put('/api/me/reviews/neon-rush', json={'rating': 2}, headers=headers)
    assert client.get('/api/me/character/ai').json()['result']['stale']
    mock_provider(monkeypatch, lambda request: httpx.Response(200, json=provider_response()))
    assert generate(client, headers).status_code == 200
    assert not client.get('/api/me/character/ai').json()['result']['stale']
    with Session(engine) as db:
        assert len(db.scalars(select(CharacterAiResult)).all()) == 1
    client.delete('/api/me/reviews/last-signal', headers=headers)
    state = client.get('/api/me/character/ai').json()
    assert not state['eligible'] and state['result']['stale']
    assert generate(client, headers).status_code == 409


def test_key_csrf_origin_input_changes_and_input_limit_prevent_external_calls(ai_player, monkeypatch):
    client, headers, _ = ai_player
    def unexpected(*args):
        pytest.fail('No provider request was expected')
    monkeypatch.setattr(ai, 'interpret', unexpected)
    assert generate(client, ORIGIN).status_code == 403
    assert generate(client, {**headers, 'Origin': 'https://attacker.example'}).status_code == 403
    assert client.post('/api/me/character/ai', json={'inputHash': '0' * 64}, headers=headers).status_code == 409
    state = client.get('/api/me/character/ai').json()
    assert client.post('/api/me/character/ai', json={'inputHash': state['inputHash'], 'userId': 1}, headers=headers).status_code == 422
    monkeypatch.setattr(ai, 'get_settings', lambda: SimpleNamespace(gemini_api_key=SecretStr(''), gemini_model=SETTINGS.gemini_model))
    assert not client.get('/api/me/character/ai').json()['configured']
    assert generate(client, headers).status_code == 503
    monkeypatch.setattr(ai, 'get_settings', lambda: SETTINGS)
    monkeypatch.setattr(ai, 'MAX_INPUT_BYTES', 1)
    assert client.get('/api/me/character/ai').json()['inputTooLarge']
    assert generate(client, headers).status_code == 413


def test_provider_failures_do_not_replace_saved_report_and_limit_attempts(ai_player, monkeypatch):
    client, headers, _ = ai_player
    mock_provider(monkeypatch, lambda request: httpx.Response(200, json=provider_response()))
    original = generate(client, headers).json()
    client.put('/api/me/reviews/neon-rush', json={'rating': 2}, headers=headers)
    mock_provider(monkeypatch, lambda request: httpx.Response(500, text='sensitive upstream body'))
    assert generate(client, headers).status_code == 502
    assert generate(client, headers).status_code == 502
    assert generate(client, headers).status_code == 429
    saved = client.get('/api/me/character/ai').json()['result']
    assert saved['report'] == original['report'] and saved['stale']


@pytest.mark.parametrize('status,body,expected', [
    (429, {}, 429), (400, {}, 503), (401, {}, 503), (403, {}, 503), (404, {}, 503), (500, {}, 502),
    (200, {}, 502), (200, {'candidates': [None]}, 502), (200, provider_response(finish='MAX_TOKENS'), 502),
    (200, provider_response(raw={'title': 'Missing fields'}), 502),
    (200, provider_response(raw={**RAW, 'observations': [{**RAW['observations'][0], 'game_slugs': ['invented']}] }), 502),
])
def test_provider_errors_and_invented_evidence_are_safely_rejected(monkeypatch, status, body, expected):
    mock_provider(monkeypatch, lambda request: httpx.Response(status, json=body))
    with pytest.raises(HTTPException) as caught:
        ai.interpret({'games': [{'slug': 'echoes-of-eden', 'title': 'Echoes of Eden', 'rating': 5}]}, SETTINGS)
    assert caught.value.status_code == expected
    assert 'fake-unit-test-key' not in caught.value.detail


@pytest.mark.parametrize('error,expected', [(httpx.ReadTimeout('private timeout'), 504), (httpx.ConnectError('private connection'), 502)])
def test_provider_network_failures_are_safe(monkeypatch, error, expected):
    def handler(request):
        raise error
    mock_provider(monkeypatch, handler)
    with pytest.raises(HTTPException) as caught:
        ai.interpret({'games': []}, SETTINGS)
    assert caught.value.status_code == expected and 'private' not in caught.value.detail


def test_inflight_generation_does_not_send_twice(ai_player, monkeypatch):
    client, headers, engine = ai_player
    def unexpected(*args):
        pytest.fail('The locked account must not call Gemini')
    monkeypatch.setattr(ai, 'interpret', unexpected)
    user_id = client.get('/api/account').json()['id']
    with engine.connect() as connection:
        connection.execute(select(ai.func.pg_advisory_xact_lock(18262, user_id)))
        assert generate(client, headers).status_code == 409


def test_changed_data_while_provider_answers_is_marked_stale(ai_player, monkeypatch):
    client, headers, engine = ai_player
    def handler(request):
        with Session(engine) as db, db.begin():
            db.scalars(select(Review).where(Review.rating == 1)).one().rating = 2
        return httpx.Response(200, json=provider_response())
    mock_provider(monkeypatch, handler)
    assert generate(client, headers).json()['stale']
