"""Serve the built React UI and existing API from one origin on managed hosts."""

from pathlib import Path, PurePosixPath

from starlette.exceptions import HTTPException
from starlette.datastructures import MutableHeaders
from starlette.staticfiles import StaticFiles

from app.main import create_app
from app.render_proxy import RenderClientAddress

CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; "
    "base-uri 'self'; frame-ancestors 'none'; form-action 'self'"
)


class BrowserHeaders:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        async def secured(message):
            if message['type'] == 'http.response.start':
                headers = MutableHeaders(scope=message)
                headers.setdefault('X-Content-Type-Options', 'nosniff')
                headers.setdefault('X-Frame-Options', 'DENY')
                headers.setdefault('Referrer-Policy', 'same-origin')
                headers.setdefault('Content-Security-Policy', CSP)
                if scope['path'] == '/api' or scope['path'].startswith('/api/'):
                    headers.setdefault('Cache-Control', 'no-store')
            await send(message)

        await self.app(scope, receive, secured)


class ReactFiles(StaticFiles):
    async def get_response(self, path, scope):
        normalized = path.replace('\\', '/')
        parts = PurePosixPath(normalized).parts
        if (parts and parts[0] == 'api') or any(part.startswith('.') for part in parts):
            raise HTTPException(404, 'Not Found')
        try:
            response = await super().get_response(path, scope)
        except HTTPException as error:
            screen = len(parts) == 2 and parts[0] in ('oyun', 'oyuncu')
            if (
                error.status_code != 404
                or (parts and parts[0] == 'assets')
                or (PurePosixPath(normalized).suffix and not screen)
            ):
                raise
            response = await super().get_response('index.html', scope)
        response.headers['Cache-Control'] = (
            'no-cache' if response.media_type == 'text/html' else 'public, max-age=3600'
        )
        return response


def create_hosted_app(directory, *, render_edge=False):
    directory = Path(directory)
    if not (directory / 'index.html').is_file():
        raise ValueError('Build the frontend before starting the hosted server.')
    application = create_app()
    application.add_middleware(BrowserHeaders)
    if render_edge:
        application.add_middleware(RenderClientAddress)
    application.mount('/', ReactFiles(directory=directory))
    return application
