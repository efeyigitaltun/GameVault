"""Resolve the Cloudflare-set client address only behind Render's internal edge.

Render documents that public web traffic traverses Cloudflare. CF-Connecting-IP
is overwritten by that edge; arbitrary X-Forwarded-For prefixes are not trusted.
Never expose addresses, header values or stable client identifiers in diagnostics.
"""

from ipaddress import ip_address, ip_network

RENDER_INTERNAL_NETWORKS = tuple(
    ip_network(value)
    for value in (
        '127.0.0.0/8',
        '10.0.0.0/8',
        '172.16.0.0/12',
        '192.168.0.0/16',
        '::1/128',
        'fc00::/7',
    )
)


def normalized_address(value):
    address = ip_address(value)
    return address.ipv4_mapped if address.version == 6 and address.ipv4_mapped else address


class RenderClientAddress:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope['type'] != 'http':
            return await self.app(scope, receive, send)
        source = 'socket'
        client = scope.get('client')
        try:
            peer = normalized_address(client[0]) if client else None
        except ValueError:
            peer = None
        trusted = peer is not None and any(peer in network for network in RENDER_INTERNAL_NETWORKS)
        if trusted:
            forwarded = [
                value for key, value in scope['headers'] if key.lower() == b'cf-connecting-ip'
            ]
            source = 'missing-edge-header'
            if forwarded:
                source = 'invalid-edge-header'
                try:
                    if len(forwarded) != 1:
                        raise ValueError('Ambiguous header.')
                    address = normalized_address(forwarded[0].decode('ascii').strip())
                    if (
                        not address.is_global
                        or address.is_multicast
                        or address.is_unspecified
                        or address.is_reserved
                    ):
                        raise ValueError('Expected a public edge client address.')
                    scope['client'] = (str(address), 0)
                    scope['scheme'] = 'https'
                    source = 'render-cloudflare'
                except (ValueError, UnicodeDecodeError):
                    pass

        # A constant category on the existing health endpoint is enough to verify
        # deployment wiring; it does not reveal the peer or resolved address.
        async def diagnostic(message):
            if scope['path'] == '/api/health' and message['type'] == 'http.response.start':
                headers = list(message.get('headers', []))
                headers.append((b'x-gamevault-client-source', source.encode('ascii')))
                message['headers'] = headers
            await send(message)

        await self.app(scope, receive, diagnostic)
