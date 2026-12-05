PRESETS = (
    {'key': 'robot', 'name': 'Robot'},
    {'key': 'mage', 'name': 'Büyücü'},
    {'key': 'knight', 'name': 'Şövalye'},
    {'key': 'astronaut', 'name': 'Astronot'},
    {'key': 'ghost', 'name': 'Hayalet'},
    {'key': 'dragon', 'name': 'Ejderha'},
)
PRESET_KEYS = {item['key'] for item in PRESETS}


def avatar_info(profile, public_username=None):
    if profile.avatar_key in PRESET_KEYS:
        return {'key': profile.avatar_key, 'url': f'/assets/avatars/{profile.avatar_key}.svg'}
    if profile.avatar_key == 'upload' and profile.avatar_version:
        path = (
            f'/api/players/{public_username}/avatar'
            if public_username
            else '/api/account/avatar/image'
        )
        return {'key': 'upload', 'url': f'{path}?v={profile.avatar_version}'}
    return None
