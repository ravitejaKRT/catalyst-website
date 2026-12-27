// Contact section: writes the visitor's message and puts it in the email and
// WhatsApp links. Nothing is sent from this page; the visitor's own app sends it.
(() => {
  const form = document.getElementById('enquiry');
  const message = document.getElementById('message');
  const email = document.getElementById('by-email');
  const whatsapp = document.getElementById('by-whatsapp');
  const opening = message.textContent;
  const mailto = email.getAttribute('href');
  const chat = whatsapp.getAttribute('href');

  const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

  const write = () => {
    const sells = form.elements.sells.value.trim().replace(/[.\s]+$/, '');
    const from = [...form.querySelectorAll('input[name=from]:checked')].map((box) => box.value);
    const text = [
      opening,
      sells && `I sell: ${sells}.`,
      from.length && `My orders come from: ${listOf(from)}.`,
    ].filter(Boolean).join(' ');
    message.textContent = text;
    email.href = `${mailto}?subject=${encodeURIComponent('Order management enquiry')}&body=${encodeURIComponent(text)}`;
    whatsapp.href = `${chat}?text=${encodeURIComponent(text)}`;
  };

  form.addEventListener('input', write);
  form.addEventListener('submit', (event) => event.preventDefault());
  write(); // the browser may have restored earlier answers

  // A link to a folded section (such as /#whatsapp) opens it.
  const unfold = () => {
    const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (target && target.tagName === 'DETAILS') {target.open = true;}
  };
  addEventListener('hashchange', unfold);
  unfold();
})();
