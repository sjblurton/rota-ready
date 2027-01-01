import { useRef } from 'react';

export function useOneAtATime<Variables>(send: (variables: Variables) => Promise<unknown>) {
  const sendInFlight = useRef(false);

  function release() {
    sendInFlight.current = false;
  }

  return (variables: Variables) => {
    if (sendInFlight.current) {
      return;
    }
    sendInFlight.current = true;
    void send(variables).then(release).catch(release);
  };
}
