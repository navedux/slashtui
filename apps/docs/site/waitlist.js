const words = {400: 'this does not look like an email address.', 429: 'that was a lot of tries. wait a minute, then send it again.'};

/** Puts someone on the waitlist, and says in words how it went. */
export async function joinList(form, send = fetch) {
  try {
    const {status} = await send('/api/waitlist', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(form)});
    if (status === 200) return {isIn: true, text: 'you are on the list.'};
    if (words[status]) return {isIn: false, ...(status === 400 && {field: 'email'}), text: words[status]};
  } catch {}
  return {isIn: false, text: 'it did not arrive. what you typed is still here, so try again.'};
}
