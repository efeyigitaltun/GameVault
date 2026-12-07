import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';

export function useEscapeToHome() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (
        event.key !== 'Escape' ||
        event.repeat ||
        event.isComposing ||
        event.defaultPrevented ||
        pathname === '/'
      )
        return;
      // The first Escape belongs to the open dialog or picker.
      if (document.querySelector('dialog[open]')) return;
      if (CSS.supports('selector(select:open)') && document.querySelector('select:open')) return;
      if (CSS.supports('selector(:popover-open)') && document.querySelector(':popover-open'))
        return;
      event.preventDefault();
      navigate('/');
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [pathname, navigate]);
}
