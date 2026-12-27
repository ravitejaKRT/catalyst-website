// The sample shop on the home page. It runs entirely in the browser with
// made-up data, and follows the product's rules: ordering holds a piece, paying
// sells it, an unpaid hold goes back on the shelf, and nothing is sold twice.
(() => {
  const PRODUCTS = [
    { id: 'marigold', name: 'Marigold silk', hi: 'मैरीगोल्ड सिल्क', price: 4200, stock: 4 },
    { id: 'peacock', name: 'Peacock cotton', hi: 'पीकॉक कॉटन', price: 1850, stock: 5 },
    { id: 'rani', name: 'Rani pink chiffon', hi: 'रानी पिंक शिफॉन', price: 2400, stock: 3 },
  ];
  const CUSTOMERS = ['Asha, Bengaluru', 'Meera, Pune', 'Lakshmi, Vizag', 'Farah, Hyderabad', 'Divya, Chennai', 'Ritu, Jaipur', 'Anjali, Kochi', 'Sneha, Nagpur'];
  const RUSH = 15;
  const total = PRODUCTS.reduce((sum, p) => sum + p.stock, 0);

  const $ = (id) => document.getElementById(id);
  const money = (n) => `₹${n.toLocaleString('en-IN')}`;
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) {node.className = className;}
    if (text !== undefined) {node.textContent = text;}
    return node;
  };

  // status: held, paid, shipped, released (not paid in time), refused (sold out)
  const STATUS = {
    held: 'Held, waiting for payment',
    paid: 'Paid, ready to pack',
    shipped: 'Shipped',
    collected: 'Paid and taken home',
    released: 'Not paid in time, back on the shelf',
    refused: 'Sold out, not accepted',
  };
  const REPLY = {
    held: (o) => [`Your ${o.product.name} is held for you. Please pay ${money(o.product.price)} to confirm order ${o.number}.`, `आपकी ${o.product.hi} साड़ी आपके लिए रोक ली गई है। ऑर्डर ${o.number} पक्का करने के लिए कृपया ${money(o.product.price)} का भुगतान करें।`],
    paid: (o) => [`We have received ${money(o.product.price)} for order ${o.number}. We will tell you when it ships.`, `ऑर्डर ${o.number} के लिए ${money(o.product.price)} मिल गए हैं। भेजते ही हम आपको बताएँगे।`],
    shipped: (o) => [`Order ${o.number} is on its way to you.`, `ऑर्डर ${o.number} आपके लिए रवाना हो गया है।`],
    collected: (o) => [`Thank you. Here is your bill for ${money(o.product.price)}.`, `धन्यवाद। यह रहा आपका ${money(o.product.price)} का बिल।`],
    released: (o) => [`We did not receive payment for order ${o.number}, so the ${o.product.name} is back on sale.`, `ऑर्डर ${o.number} का भुगतान नहीं मिला, इसलिए ${o.product.hi} साड़ी फिर से बिक्री पर है।`],
    refused: (o) => [`Sorry, the ${o.product.name} has just sold out. You have not been charged.`, `माफ़ कीजिए, ${o.product.hi} साड़ी अभी-अभी बिक गई। आपसे कोई पैसा नहीं लिया गया है।`],
  };

  const channels = [...document.querySelectorAll('#channel input')];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let orders;
  let nextNumber;
  let latest;
  let timer;

  const using = (order, ...statuses) => statuses.includes(order.status);
  const left = (product) => product.stock - orders.filter((o) => o.product === product && using(o, 'held', 'paid', 'shipped', 'collected')).length;

  // ---- Shelf ----
  const stacks = new Map();
  for (const product of PRODUCTS) {
    const button = el('button', `stack ${product.id}`);
    button.type = 'button';
    const pile = el('span', 'pile');
    pile.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < product.stock; i += 1) {pile.append(el('span', 'saree'));}
    const count = el('span', 'count');
    button.append(pile, el('span', 'name', product.name), el('span', 'price', money(product.price)), count);
    button.addEventListener('click', () => {
      stopRush();
      $('verdict').textContent = '';
      place(product, channels.find((c) => c.checked));
      render();
    });
    $('shelf').append(button);
    stacks.set(product, { pile, count });
  }

  const renderShelf = () => {
    for (const [product, { pile, count }] of stacks) {
      const n = left(product);
      // The pile is drawn top first, so the first pieces are the ones taken.
      [...pile.children].forEach((saree, i) => saree.classList.toggle('gone', i < product.stock - n));
      count.textContent = n === 0 ? 'Sold out' : `${n} left`;
      count.classList.toggle('none', n === 0);
    }
  };

  // ---- Orders ----
  const place = (product, channel) => {
    const order = {
      number: nextNumber,
      product,
      customer: CUSTOMERS[nextNumber % CUSTOMERS.length],
      channel: channel.dataset.in,
      status: left(product) === 0 ? 'refused' : channel.value === 'counter' ? 'collected' : 'held',
    };
    nextNumber += 1;
    orders.unshift(order);
    latest = order;
    return order;
  };

  const move = (order, status) => {
    order.status = status;
    latest = order;
    render();
    // The pressed button is gone now: keep keyboard users in the order list.
    const row = $('orders').querySelector(`[data-number="${order.number}"]`);
    (row.querySelector('button') || $('orders')).focus({ preventScroll: true });
  };

  const action = (order, label, status) => {
    const button = el('button', '', label);
    button.type = 'button';
    button.setAttribute('aria-label', `${label}, order ${order.number}`);
    button.addEventListener('click', () => move(order, status));
    return button;
  };

  const renderOrders = () => {
    const list = $('orders');
    list.replaceChildren(...orders.map((order) => {
      const row = el('li', order.status);
      row.dataset.number = order.number;
      row.append(
        el('strong', '', `${order.product.name}, ${money(order.product.price)}`),
        el('span', 'from', `${order.customer}, from ${order.channel}`),
        el('span', 'status', STATUS[order.status]),
      );
      if (order.status === 'held') {
        const actions = el('span', 'do');
        actions.append(action(order, 'Payment received', 'paid'), action(order, 'Time ran out', 'released'));
        row.append(actions);
      } else if (order.status === 'paid') {
        const actions = el('span', 'do');
        actions.append(action(order, 'Mark as shipped', 'shipped'));
        row.append(actions);
      }
      return row;
    }));
    if (!orders.length) {list.append(el('li', 'empty', 'No orders yet. Tap a saree on the shelf.'));}
  };

  const renderReply = () => {
    const hindi = document.querySelector('input[name=lang]:checked').value === 'hi';
    const reply = $('reply');
    reply.lang = hindi ? 'hi' : 'en-IN';
    reply.textContent = latest
      ? REPLY[latest.status](latest)[hindi ? 1 : 0]
      : hindi ? 'पहला ऑर्डर आते ही जवाब यहाँ दिखेगा।' : 'The reply appears here with the first order.';
  };

  const renderHint = () => {
    const channel = channels.find((c) => c.checked);
    $('hint').textContent = channel.dataset.status === 'live'
      ? `${channel.dataset.name} orders work today.`
      : `${channel.dataset.name} is ${channel.dataset.status === 'soon' ? 'coming soon' : 'planned'}. This is how it will work.`;
  };

  const render = () => {
    const held = orders.filter((o) => using(o, 'held')).length;
    const sold = orders.filter((o) => using(o, 'paid', 'shipped', 'collected')).length;
    $('tally').textContent = `${total} sarees: ${total - held - sold} on the shelf, ${held} held, ${sold} sold`;
    renderShelf();
    renderOrders();
    renderReply();
  };

  // ---- A rush: more customers than sarees ----
  const stopRush = () => {
    clearInterval(timer);
    timer = undefined;
    $('rush').disabled = false;
  };
  const clear = () => {
    stopRush();
    orders = [];
    nextNumber = 1001;
    latest = undefined;
    $('verdict').textContent = '';
  };

  $('rush').addEventListener('click', () => {
    clear();
    render();
    $('rush').disabled = true;
    let arrived = 0;
    const arrive = () => {
      const order = place(PRODUCTS[(arrived * 2) % PRODUCTS.length], channels[arrived % channels.length]);
      if (order.status === 'held' && arrived % 3 === 0) {order.status = 'paid';}
      arrived += 1;
    };
    const finish = () => {
      stopRush();
      const refused = orders.filter((o) => using(o, 'refused')).length;
      $('verdict').textContent = `${RUSH} customers, ${total} sarees. ${RUSH - refused} got one, ${refused} were told it had sold out, and nothing was sold twice.`;
    };
    if (calm.matches) {
      while (arrived < RUSH) {arrive();}
      render();
      finish();
      return;
    }
    timer = setInterval(() => {
      arrive();
      render();
      if (arrived === RUSH) {finish();}
    }, 320);
  });

  $('reset').addEventListener('click', () => {
    clear();
    render();
  });
  for (const input of channels) {input.addEventListener('change', renderHint);}
  for (const input of document.querySelectorAll('input[name=lang]')) {input.addEventListener('change', renderReply);}

  clear();
  render();
  renderHint();
  $('shop').hidden = false;
})();
