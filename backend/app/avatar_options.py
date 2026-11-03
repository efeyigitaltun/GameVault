PRESETS = (
    {'key': 'robot', 'name': 'Robot'},
    {'key': 'mage', 'name': 'Büyücü'},
    {'key': 'knight', 'name': 'Şövalye'},
    {'key': 'astronaut', 'name': 'Astronot'},
    {'key': 'ghost', 'name': 'Hayalet'},
    {'key': 'dragon', 'name': 'Ejderha'},
)
PRESET_KEYS = {item['key'] for item in PRESETS}


def avatar_info(profile):
    if profile.avatar_key in PRESET_KEYS:
        return {'key': profile.avatar_key, 'url': f'/assets/avatars/{profile.avatar_key}.svg'}
    if profile.avatar_key == 'upload' and profile.avatar_version:
        return {'key': 'upload', 'url': f'/api/account/avatar/image?v={profile.avatar_version}'}
    return None
