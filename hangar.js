// The Hangar's shelf, out of hulls.js, which tools/hullsheet.py writes from the
// game's own lists, so the page never disagrees with the game about a name or a
// price.
(function () {
  'use strict';
  var data = window.HANGAR, shelf = document.getElementById('shelf');
  if (!data || !window.Boat) return;
  var hulls = data.hulls, groups = data.groups;
  var name = document.getElementById('stage-name'), cost = document.getElementById('stage-cost');
  var where = document.getElementById('stage-where'), count = document.getElementById('stage-count');
  var canvas = document.getElementById('stage-hull'), chips = document.getElementById('chips');
  var narrow = window.matchMedia('(max-width: 860px)');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var filter = -1, current = 0, slots = [], coin = null, boat = null, bubbles = new window.Bubbles(), time = 0, puffed = 0;

  function place(group) {
    var g = groups[group];
    if (g.name === 'Atlas') return 'A coin for every full lap of the route';
    if (g.name === 'Hidden') return '';
    return g.from ? g.name + ', from ' + g.from + ' M' : g.name;
  }
  function shown() {
    return hulls.map(function (hull, i) { return i; })
      .filter(function (i) { return filter < 0 || hulls[i].band === filter; });
  }
  function badge(kind, name) {
    var one = document.createElement(kind);
    one.className = name;
    one.setAttribute('aria-hidden', 'true');
    return one;
  }
  function medal(at) {
    var one = badge('i', 'medal');
    one.style.setProperty('--i', at);
    return one;
  }
  // The coin is made once and kept, since it is always turning.
  function payment() {
    if (!coin) {
      coin = badge('canvas', 'coin');
      window.spinCoin(coin, 35);
    }
    return coin;
  }
  function show(i) {
    var hull = hulls[current = i], list = shown();
    boat = new window.Boat(i);
    canvas.setAttribute('aria-label', hull.name);
    name.textContent = hull.name;
    cost.textContent = '';
    if (hull.medal !== null) cost.append(medal(hull.medal));
    else if (groups[hull.band].name === 'Atlas') cost.append(payment());
    cost.append(hull.cost);
    where.textContent = place(hull.band);
    count.textContent = (list.indexOf(i) + 1) + ' OF ' + list.length;
    // One stop for the Tab key: the arrow keys go along the rest.
    slots.forEach(function (slot, s) {
      slot.setAttribute('aria-current', String(s === i));
      slot.tabIndex = s === i ? 0 : -1;
    });
    window.dispatchEvent(new CustomEvent('hull', { detail: i }));
  }
  function step(by) {
    var list = shown();
    show(list[(list.indexOf(current) + by + list.length) % list.length]);
  }
  function choose(group) {
    filter = group;
    chips.querySelectorAll('button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.group) === group));
    });
    slots.forEach(function (slot, s) { slot.parentNode.hidden = group >= 0 && hulls[s].band !== group; });
    shelf.scrollTop = 0;
    show(shown()[0]);
  }

  // Up two and a half cells of the hull and back, as it does in the game, with
  // three bubbles from the screw every second or so.
  window.standCanvas(canvas, function (pen, passed, wide, tall) {
    time += passed;
    var broad = Math.min(wide * 0.62, tall * 1.08), cell = broad / 53;
    var y = tall / 2 + cell * 1.2 - cell * 2.5 * (0.5 - 0.5 * Math.cos(time * 5.7));
    if (passed && time - puffed > 1.1) {
      puffed = time;
      bubbles.puff(wide / 2 - cell * 23, y, 3, cell * 2);
    }
    bubbles.paint(pen);
    pen.save();
    pen.translate(wide / 2, y);
    boat.paint(pen, broad);
    pen.restore();
  });

  ['All ' + hulls.length].concat(groups.map(function (g) { return g.name.replace(/^The /, ''); }))
    .forEach(function (label, n) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip';
      button.textContent = label;
      button.dataset.group = n - 1;
      button.addEventListener('click', function () { choose(n - 1); });
      chips.append(button);
    });
  hulls.forEach(function (hull, i) {
    var item = document.createElement('li'), slot = document.createElement('button');
    var art = document.createElement('i'), label = document.createElement('b'), price = document.createElement('small');
    slot.type = 'button';
    slot.className = 'slot';
    art.className = 'hull';
    art.style.setProperty('--col', i % 10);
    art.style.setProperty('--row', Math.floor(i / 10));
    label.textContent = hull.name;
    price.textContent = hull.cost;
    slot.append(art, label, price);
    slot.setAttribute('aria-label', hull.name + ', ' + hull.cost);
    slot.addEventListener('click', function () {
      show(i);
      if (narrow.matches) canvas.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    });
    item.append(slot);
    shelf.append(item);
    slots.push(slot);
  });
  document.getElementById('stage-prev').addEventListener('click', function () { step(-1); });
  document.getElementById('stage-next').addEventListener('click', function () { step(1); });
  // The slot says its own name when it gets the focus, so the stage doesn't then.
  var berth = document.querySelector('.stage');
  shelf.addEventListener('focusin', function () { berth.setAttribute('aria-live', 'off'); });
  shelf.addEventListener('focusout', function () { berth.setAttribute('aria-live', 'polite'); });
  // The arrow keys step along the shelf, and the focus goes with them.
  shelf.addEventListener('keydown', function (event) {
    var by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    step(by);
    slots[current].focus();
  });
  choose(-1);
})();
