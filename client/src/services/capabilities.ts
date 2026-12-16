import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { API_BASE_URL } from './mobileConfig';

let known: boolean | undefined;
let checkedAt = 0;
let pending: Promise<boolean> | undefined;

function load() {
  if (known !== undefined && Date.now() - checkedAt < 60_000)
    return Promise.resolve(known);
  if (!pending) {
    pending = fetch(API_BASE_URL + '/api/health')
      .then(async response => {
        if (!response.ok) return false;
        known = (await response.json()).features?.community === true;
        checkedAt = Date.now();
        return known === true;
      })
      .catch(() => known ?? false)
      .finally(() => {
        pending = undefined;
      });
  }
  return pending;
}

export function useCommunityAvailable() {
  const [available, setAvailable] = useState(known ?? false);
  useEffect(() => {
    let live = true;
    function refresh() {
      void load().then(value => {
        if (live) setAvailable(value);
      });
    }
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return available;
}
