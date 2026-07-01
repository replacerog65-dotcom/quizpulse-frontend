import Echo from 'laravel-echo'
import Pusher from 'pusher-js'

window.Pusher = Pusher

function makeEcho() {
  const scheme = import.meta.env.VITE_REVERB_SCHEME || 'http'
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000'

  return new Echo({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY || 'quizpulse-key',
    wsHost: import.meta.env.VITE_REVERB_HOST || 'localhost',
    wsPort: Number(import.meta.env.VITE_REVERB_PORT) || 8080,
    wssPort: Number(import.meta.env.VITE_REVERB_PORT) || 8080,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    authEndpoint: `${apiUrl}/broadcasting/auth`,
    auth: {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('qp_token') || ''}`,
      },
    },
  })
}

let _echo = null

export function getEcho() {
  if (!_echo) _echo = makeEcho()
  return _echo
}

// Call after login so the auth header picks up the fresh token
export function resetEcho() {
  if (_echo) {
    _echo.disconnect()
    _echo = null
  }
}
