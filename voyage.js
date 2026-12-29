// The sea chart and the sticker album out of the game's MY VOYAGE, put together
// the way the game does it. tools/sitevoyage.py makes their pictures, and
// voyage/plan.json says where everything goes and what is said of everybody.
// Whatever water one of them is turned to, the other one goes to as well.
(function () {
  'use strict';
  var box = document.getElementById('voyage-box');
  if (!box || !window.Swimmer) return;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var plan = null, water = 0, dial = null, album = null;
  // Whichever is picked in the Hangar is the one in the glass.
  var boat = new window.Boat(0);
  window.addEventListener('hull', function (event) { boat = new window.Boat(event.detail); });

  function byId(id) { return document.getElementById(id); }
  // Only what has changed, or it is read aloud again.
  function say(one, text) { if (one.textContent !== text) one.textContent = text; }
  function clamp(n, low, high) { return Math.max(low, Math.min(high, n)); }
  function isHere(picture) { return picture.complete && picture.naturalWidth > 0; }
  function units(n) { return 'calc(' + n + ' * var(--u))'; }
  function make(kind, look, inside) {
    var one = document.createElement(kind);
    if (look) one.className = look;
    if (kind === 'button') one.type = 'button';
    if (inside) inside.append(one);
    return one;
  }
  // About its middle, in units of what it is in.
  function place(one, x, y, wide, tall, lean) {
    one.style.cssText += ';left:' + units(x - wide / 2) + ';top:' + units(y - tall / 2) + ';width:' + units(wide) +
      ';height:' + units(tall) + (lean ? ';transform:rotate(' + lean + 'deg)' : '');
    return one;
  }
  function picture(name, inside) {
    var one = make('img', '', inside);
    one.alt = '';
    one.src = window.fresh('voyage/' + name + '.webp');
    return one;
  }
  function wobble(one, lean) {
    if (calm || one.getAnimations().length) return;
    one.animate([[0, 1], [4, 1.07], [-3, 1.04], [1.7, 1.02], [0, 1]].map(function (at) {
      return { transform: 'rotate(' + (lean + at[0]) + 'deg) scale(' + at[1] + ')' };
    }), { duration: 480, easing: 'ease-out' });
  }

  // One of the waters, and maybe somebody who lives there.
  function go(next, who) {
    water = next;
    tellOf(plan.waters[water]);
    dial.swing(water);
    album.turn(water, who);
  }
  function tellOf(here) {
    byId('water-name').textContent = here.name;
    byId('water-span').textContent = here.from + ' M TO ' + here.to + ' M';
    byId('water-place').textContent = here.place;
    byId('water-fact').textContent = here.fact;
  }

  // ----------------------------------------------------------------- the chart

  // In the game's points from the middle of it: how far round it is from one
  // porthole to the next, how far out they are and how large, the glass, and
  // how far the pictures of the ring and of its clasp are from one another.
  var STEP = 30, OUT = 137, PORTHOLE = 32, GLASS = 80.2, WHEEL = 2.5, RIDGE = 7.5;
  // The canvas: how wide and tall it is, and where on it the middle is.
  var WIDE = 388, TALL = 391, MIDDLE = [194, 191];
  // How fast each layer of the water goes by in the glass.
  var PACE = { far: 5, middle: 15, floor: 28 };

  function between(from, to) {
    var off = (to - from) % 360;
    return off > 180 ? off - 360 : off < -180 ? off + 360 : off;
  }
  function wrapped(n, count) { return (n % count + count) % count; }
  function spot(degrees) {
    var angle = degrees * Math.PI / 180;
    return [OUT * Math.sin(angle), -OUT * Math.cos(angle)];
  }

  function Dial(canvas) {
    var art = plan.dial.art, sheet = window.fetchArt('voyage/dial'), bubbles = new window.Bubbles();
    var rode = 9, puffed = 0, gone = 0;
    // Where the hoop is, in degrees from the reef, what it is on its way to, and
    // the water it has come to rest on.
    var turn = 0, way = null, rested = 0;
    // How far each porthole has given way to it, and what is in the glass.
    var given = plan.waters.map(function (one, n) { return n ? 0 : 1; });
    var shown = [{ at: 0, seen: 1 }], tanks = {}, darts = null;
    // The dots from each water to the next, of which the hoop hides some.
    var ways = plan.dial.ways.map(function (one, n) {
      return { which: hidden(n), last: 0, share: 1 };
    });

    function hidden(n) { return rested === n ? 1 : rested === (n + 1) % 12 ? 2 : 0; }

    function put(pen, name, x, y, by) {
      var one = art[name], w = one[2] / 2 * by, h = one[3] / 2 * by;
      pen.drawImage(sheet, one[0], one[1], one[2], one[3], x + one[4] - w / 2, y + one[5] - h / 2, w, h);
    }
    function rest(on) {
      rested = on;
      ways.forEach(function (one, n) {
        var which = hidden(n);
        if (which === one.which) return;
        one.last = one.which;
        one.which = which;
        one.share = 0;
      });
    }

    this.swing = function (next) {
      show(next);
      var by = between(turn, next * STEP);
      if (Math.abs(by) < 0.01) {
        // Sent back before it had left, which it has not while nobody sees it.
        if (way) {
          way = null;
          turn = next * STEP;
          rest(next);
        }
        return;
      }
      way = { from: turn, by: by, to: next, time: 0, seconds: calm ? 0.01 : 0.2 + 0.05 * Math.abs(by) / STEP };
      rest(null);
    };
    function show(next) {
      if (shown[shown.length - 1].at === next) return;
      shown = shown.filter(function (one) { return one.seen; }).concat({ at: next, seen: 0 });
      darts = null;
      fetchSea(next);
    }
    function fetchSea(at) {
      var here = plan.waters[at];
      return ['far-' + here.scene, 'middle-' + here.scene, here.floor].map(function (name) {
        return window.fetchArt('sea/' + name);
      });
    }

    // A water as a dive has it, a good deal smaller, going by.
    function fill(pen, at, seen) {
      var here = plan.waters[at], look = plan.dial.glasses[at], light = look.light, art = fetchSea(at);
      if (!tanks[at]) {
        tanks[at] = look.life.map(function (one) {
          var fish = new window.Swimmer(one.family, 0.6);
          fish.size = one.scale;
          fish.wide = fish.plan.size[0] * one.scale;
          fish.tall = fish.plan.size[1] * one.scale;
          fish.home = one.at;
          return fish;
        });
      }
      pen.save();
      pen.globalAlpha = seen;
      window.pourSea(pen, here.wash, 1, -GLASS, -GLASS, GLASS * 2, GLASS * 2);
      pen.save();
      pen.translate(light.at[0], light.at[1]);
      pen.scale(light.size[0] / 2, light.size[1] / 2);
      var glow = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      [[0, 1], [0.35, 0.62], [0.7, 0.16], [1, 0]].forEach(function (stop) {
        glow.addColorStop(stop[0], 'rgba(' + light.colour.join() + ',' + light.strength * stop[1] + ')');
      });
      pen.fillStyle = glow;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
      function strip(layer, picture, wide, tall, pace) {
        if (!isHere(picture)) return;
        wide *= layer.scale;
        tall *= layer.scale;
        for (var x = -layer.at * layer.scale - gone * pace % wide - wide; x < GLASS; x += wide) {
          if (x + wide > -GLASS) pen.drawImage(picture, x, layer.foot - tall, wide + 0.4, tall);
        }
      }
      strip(look.far, art[0], 1200, 852, PACE.far);
      pen.fillStyle = 'rgb(' + look.under.join() + ')';
      pen.fillRect(-GLASS, look.far.foot, GLASS * 2, GLASS);
      strip(look.middle, art[1], 864, 852, PACE.middle);
      strip(look.floor, art[2], 432, 112, PACE.floor);
      tanks[at].forEach(function (fish, n) {
        fish.x = fish.home[0] + (darts && darts.fish === n ? dart(fish) : 0);
        fish.y = fish.home[1];
        fish.paint(pen);
      });
      pen.restore();
    }
    // Off ahead, out of the glass, and in again from behind.
    function dart(fish) {
      var time = darts.time, out = GLASS + 40 - fish.home[0], back = -GLASS - 40 - fish.home[0];
      if (time < 0.55) return out * Math.pow(time / 0.55, 2);
      if (time < 1.05) return out;
      return back * Math.pow(1 - Math.min(1, (time - 1.05) / 1.8), 2);
    }

    function step(passed) {
      if (!calm) gone += passed;
      rode += passed;
      if (darts && (darts.time += passed) > 2.9) darts = null;
      if (way) {
        way.time += passed;
        var left = 1 - Math.min(1, way.time / way.seconds);
        turn = way.from + way.by * (1 - left * left * left);
        if (!left) {
          turn = way.to * STEP;
          rest(way.to);
          way = null;
        }
      }
      given = given.map(function (now, n) {
        return clamp(now + (n === rested ? passed : -passed) / 0.15, 0, 1);
      });
      ways.forEach(function (one) { one.share = Math.min(1, one.share + passed / 0.15); });
      shown.forEach(function (one) { one.seen = Math.min(1, one.seen + passed / 0.25); });
      // Whatever is behind one that is all there can go.
      for (var n = shown.length - 1; n > 0; n--) {
        if (shown[n].seen === 1) shown = shown.slice(n);
      }
      if (passed && !calm && (puffed += passed) > 0.7) {
        puffed = 0;
        bubbles.puff(-8, 26, 1, 2);
      }
    }

    window.standCanvas(canvas, function (pen, passed, wide) {
      step(passed);
      if (!isHere(sheet)) return;
      pen.save();
      pen.scale(wide / WIDE, wide / WIDE);
      pen.translate(MIDDLE[0], MIDDLE[1]);
      var hoop = spot(turn), tooth = Math.round(turn / WHEEL), ridge = Math.round(turn / RIDGE);
      put(pen, 'case', 0, 0, 1);
      put(pen, 'glow', hoop[0], hoop[1], 1);
      // The light on the ring comes from the upper left however it is turned, so
      // it is one of three pictures, and its clasp one of forty eight.
      pen.save();
      pen.rotate((turn - tooth * WHEEL) * Math.PI / 180);
      put(pen, 'wheel-' + wrapped(tooth, 3), 0, 0, 1);
      pen.restore();
      ways.forEach(function (one, n) {
        [[one.last, 1 - one.share], [one.which, one.share]].forEach(function (pair) {
          pen.globalAlpha = pair[1];
          if (pair[1]) {
            plan.dial.ways[n][pair[0]].forEach(function (mark) { put(pen, mark.art + '-gold', mark.at[0], mark.at[1], 1); });
          }
        });
      });
      plan.waters.forEach(function (here, n) {
        var at = spot(n * STEP);
        pen.globalAlpha = 1;
        put(pen, 'open-' + here.scene, at[0], at[1], 1 + 0.06 * given[n]);
        pen.globalAlpha = 1 - given[n];
        put(pen, 'shine', at[0], at[1], 1);
        put(pen, 'rim', at[0], at[1], 1);
      });
      pen.globalAlpha = 1;

      pen.save();
      pen.beginPath();
      pen.arc(0, 0, GLASS, 0, 7);
      pen.clip();
      shown.forEach(function (one) { fill(pen, one.at, one.seen); });
      bubbles.paint(pen);
      var ride = rode < 0.6 ? Math.sin(rode / 0.6 * Math.PI) : 0;
      pen.translate(plan.dial.boat.at[0], plan.dial.boat.at[1] - 7 * ride - (calm ? 0 : 1.5 + 1.5 * Math.sin(gone * 2.4)));
      pen.rotate(-0.12 * ride);
      boat.paint(pen, 53 * plan.dial.boat.scale);
      pen.restore();

      put(pen, 'eye', 0, 0, 1);
      pen.save();
      pen.rotate((turn - ridge * RIDGE) * Math.PI / 180);
      put(pen, 'clasp-' + wrapped(ridge, 48), 0, 0, 1);
      pen.restore();
      put(pen, 'hoop', hoop[0], hoop[1], 1);
      pen.restore();
    });

    // A tap on the glass: the nearest one shoots off, and the boat rides what
    // it leaves.
    canvas.addEventListener('click', function (event) {
      var edge = canvas.getBoundingClientRect(), by = WIDE / edge.width;
      var x = (event.clientX - edge.left) * by - MIDDLE[0], y = (event.clientY - edge.top) * by - MIDDLE[1];
      if (Math.hypot(x, y) > GLASS || calm) return;
      if (rode > 0.6) rode = 0;
      var fish = tanks[shown[shown.length - 1].at];
      if (darts || !fish) return;
      darts = { time: 0, fish: fish.reduce(function (best, one, n) {
        return Math.hypot(one.x - x, one.y - y) < Math.hypot(fish[best].x - x, fish[best].y - y) ? n : best;
      }, 0) };
    });

    var ring = byId('dial-ring');
    this.buttons = plan.waters.map(function (here, n) {
      var button = make('button', '', ring), at = spot(n * STEP);
      button.setAttribute('aria-label', here.name);
      button.style.cssText = 'left:' + (MIDDLE[0] + at[0] - PORTHOLE) / WIDE * 100 + '%;top:' +
        (MIDDLE[1] + at[1] - PORTHOLE) / TALL * 100 + '%';
      button.addEventListener('click', function () { go(n); });
      return button;
    });
  }

  // ----------------------------------------------------------------- the album

  // The album is measured from the top left of its covers' canvas, and the paper
  // starts at the spine.
  var SPINE = 32, EDGE = 335, TABS = (595 - 20) / 12;

  function Album(book) {
    var self = this, leaf = null, who = null, asked = 0, from = null, swiped = false;
    var name = byId('album-name'), kind = byId('album-kind'), back = byId('album-back');
    var inner = make('div', 'inner', book);
    picture('book', inner).className = 'covers';
    var tabs = plan.waters.map(function (here, n) {
      var tab = make('button', 'tab', inner);
      tab.setAttribute('aria-label', 'The page for ' + here.name);
      tab.style.cssText = '--n:' + n + ';top:' + units(8 + TABS * n) + ';z-index:' + (12 - n) +
        ';background-image:url(' + window.fresh('voyage/tabs.webp') + ')';
      tab.addEventListener('click', function () { go(n); });
      return tab;
    });

    function badge(n, wide, inside) {
      var one = make('i', 'badge', inside);
      one.style.cssText = '--n:' + n + ';width:' + units(wide) + ';height:' + units(wide);
      return one;
    }
    function label(x, y, wide, tall, lean, look, inside) {
      return place(make('div', 'label-' + look, inside), x - SPINE, y, wide + 18, tall + 18, lean);
    }
    function short(n) { return plan.waters[n].name.replace(/^THE /, ''); }

    // A water's page, with everybody who lives there stuck on it.
    function lay(at) {
      var here = plan.waters[at], page = make('div', 'leaf');
      picture('page-' + here.scene, page).className = 'sheet';
      here.life.forEach(function (one) {
        var them = plan.animals[one.who], button = make('button', 'met', page);
        place(button, one.at[0] - SPINE, one.at[1], them.size[0], them.size[1]);
        button.setAttribute('aria-label', them.name + ', ' + them.kind);
        var sticker = picture('met-' + one.who, button);
        sticker.style.transform = 'rotate(' + one.lean + 'deg)';
        var written = make('b', '', button);
        written.textContent = them.name;
        written.style.top = units(one.foot + 16.5 - one.at[1] + them.size[1] / 2);
        written.style.left = units(one.name - one.at[0] + them.size[0] / 2);
        button.addEventListener('pointerenter', function (event) {
          if (event.pointerType === 'mouse') wobble(sticker, one.lean);
        });
        button.addEventListener('click', function () { go(at, one.who); });
      });
      return page;
    }

    // Somebody's own page: the big sticker over the water they live in, where
    // else to find them, and one true thing about them.
    function layOne(at, id) {
      var here = plan.waters[at], them = plan.animals[id], page = make('div', 'leaf deep');
      picture('deep-' + here.scene, page).className = 'sheet';
      var sea = make('div', 'sea', page), away = make('i', 'away', sea);
      away.style.cssText = '--beats:' + here.away[0] + ';width:' + units(here.away[1]) + ';height:' + units(here.away[2]) +
        ';background-image:url(' + window.fresh('voyage/away-' + here.scene + '.webp') + ')';
      for (var n = 0; n < 3; n++) make('i', 'ray', sea).style.setProperty('--n', n);

      var button = make('button', 'big', page);
      place(button, them.at[0] - SPINE, them.at[1], them.large[0], them.large[1]);
      button.setAttribute('aria-label', them.name);
      var sticker = picture('large-' + id, button);
      sticker.style.transform = 'rotate(' + them.lean + 'deg)';
      them.lit.forEach(function (lit, n) {
        var glint = make('i', 'glint', button);
        place(glint, lit[0] + them.large[0] / 2, lit[1] + them.large[1] / 2, [38, 26, 23][n], [38, 26, 23][n]);
        glint.style.animationDelay = [0, -1.7, -2.9][n] + 's';
      });
      button.addEventListener('click', function () { wobble(sticker, them.lean); });

      var home = label(141, 358, 190, 46, -1.2, 'white home', page);
      badge(at, 35, home);
      make('span', '', home).textContent = here.name;
      var others = plan.waters.map(function (one, n) { return n; }).filter(function (n) {
        return n !== at && plan.waters[n].life.some(function (one) { return one.who === id; });
      });
      if (others.length) {
        var few = others.length < 3;
        var also = label(few ? 41 + 71 * others.length : 183.5, 406, few ? 142 * others.length - 10 : 273, 34, 0.4, 'white also', page);
        others.forEach(function (n) {
          var link = make('button', '', also);
          link.setAttribute('aria-label', 'Also in ' + plan.waters[n].name);
          badge(n, 24, link);
          if (few) make('span', '', link).textContent = short(n);
          link.addEventListener('click', function () { go(n); });
        });
      }
      var said = label(183.5, others.length ? 494 : 474, 272, 96, 0.6, 'cream fact', page);
      make('p', '', said).textContent = them.fact;
      return page;
    }

    // A name at the edge of the page keeps to the page.
    function fit(page) {
      var unit = inner.offsetWidth / 393, room = (EDGE - SPINE) * unit;
      page.querySelectorAll('.met b').forEach(function (one) {
        var middle = one.parentNode.offsetLeft + one.offsetLeft, half = one.offsetWidth / 2 + 5 * unit;
        var by = clamp(middle, half, room - half) - middle;
        if (by) one.style.marginLeft = units(by / unit);
      });
      // And the name of a water to its label.
      var said = page.querySelector('.home span');
      if (said) said.style.fontSize = units(Math.min(25, 25 * 134 * unit / said.offsetWidth));
    }

    // The paper goes over about the spine: the one that was open goes away over
    // the next, or the one before comes back over it.
    this.turn = function (next, id) {
      id = id || null;
      if (leaf && self.at === next && who === id) return;
      var isOn = self.at === next ? !!id && (!who || isAfter(next, id)) : next > self.at;
      var page = id ? layOne(next, id) : lay(next), mine = ++asked;
      self.at = next;
      who = id;
      var here = plan.waters[next];
      say(name, id ? plan.animals[id].name : here.name);
      say(kind, id ? plan.animals[id].kind : here.life.length + ' FRIENDS TO MEET');
      back.hidden = !id;
      byId('album-hint').hidden = !!id;
      byId('album-prev').setAttribute('aria-label', id ? 'The previous animal' : 'The previous water');
      byId('album-next').setAttribute('aria-label', id ? 'The next animal' : 'The next water');
      tabs.forEach(function (tab, n) {
        if (n === next) tab.setAttribute('aria-current', 'true');
        else tab.removeAttribute('aria-current');
      });
      dial.buttons.forEach(function (button, n) {
        if (n === next) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
      // Its paper first, or there is a hole in the album while it comes.
      Promise.all(Array.prototype.map.call(page.querySelectorAll('.sheet,.big img'), function (one) {
        return one.decode().catch(function () { /* A page without its picture is still a page. */ });
      })).then(function () { if (mine === asked) over(page, isOn); });
    };
    function isAfter(at, id) {
      var life = plan.waters[at].life, order = life.map(function (one) { return one.who; });
      var by = order.indexOf(id) - order.indexOf(who);
      return by === 1 || by < -1;
    }
    function over(page, isOn) {
      // The sticker or the tab that was pressed goes away under the finger.
      var old = leaf, on = document.activeElement, hadFocus = old && (old.contains(on) || on === tabs[self.at]);
      // One that is still on its way over is there already.
      inner.querySelectorAll('.leaf').forEach(function (one) { if (one !== old) one.remove(); });
      leaf = page;
      tabs.forEach(function (tab, n) { tab.classList.toggle('is-open', n === self.at); });
      inner.append(page);
      fit(page);
      if (hadFocus) byId('album-plate').focus({ preventScroll: true });
      if (!old) return;
      if (calm) { old.remove(); return; }
      var turning = isOn ? old : page;
      turning.style.zIndex = 40;
      turning.animate(isOn ? [{ transform: 'none' }, { transform: 'scaleX(0)' }] : [{ transform: 'scaleX(0)' }, { transform: 'none' }],
        { duration: 240, easing: isOn ? 'ease-in' : 'ease-out', fill: 'both' }).onfinish = function () {
        old.remove();
        this.cancel();
        if (leaf === page) page.style.zIndex = '';
      };
    }

    // The next of whatever it is open at, round and round.
    function step(by) {
      var life = plan.waters[self.at].life;
      if (!who) return go(wrapped(self.at + by, 12));
      var n = life.findIndex(function (one) { return one.who === who; });
      go(self.at, life[wrapped(n + by, life.length)].who);
    }
    byId('album-prev').addEventListener('click', function () { step(-1); });
    byId('album-next').addEventListener('click', function () { step(1); });
    back.addEventListener('click', function () {
      go(self.at);
      byId('album-plate').focus({ preventScroll: true });
    });
    // A finger drawn across a page turns it, and is not a tap on what it lets go
    // over. Two of them, or one on a page that has been zoomed in to, are only
    // looking about.
    book.addEventListener('pointerdown', function (event) {
      var isZoomed = window.visualViewport && window.visualViewport.scale > 1.05;
      from = event.isPrimary && !isZoomed ? [event.clientX, event.clientY] : null;
      swiped = false;
    });
    book.addEventListener('pointerup', function (event) {
      if (!from) return;
      var across = event.clientX - from[0];
      if (Math.abs(across) > 36 && Math.abs(across) > Math.abs(event.clientY - from[1])) {
        swiped = true;
        step(across < 0 ? 1 : -1);
      }
      from = null;
    });
    book.addEventListener('pointercancel', function () { from = null; });
    book.addEventListener('click', function (event) {
      if (!swiped) return;
      swiped = false;
      event.stopPropagation();
    }, true);

    // Every so often one of the stickers catches the light.
    var isSeen = false;
    new IntersectionObserver(function (seen) { isSeen = seen[seen.length - 1].isIntersecting; }).observe(book);
    if (!calm) setInterval(function () {
      if (!isSeen || who || !leaf || document.hidden) return;
      var all = leaf.querySelectorAll('.met'), n = Math.floor(Math.random() * all.length);
      var one = plan.waters[self.at].life[n];
      if (!one || !all[n]) return;
      wobble(all[n].querySelector('img'), one.lean);
      var glint = make('i', 'glint once', all[n]);
      glint.onanimationend = function () { glint.remove(); };
    }, 3400);
  }

  new IntersectionObserver(function (seen, watch) {
    if (!seen[seen.length - 1].isIntersecting) return;
    watch.disconnect();
    fetch(window.fresh('voyage/plan.json')).then(function (answer) { return answer.json(); }).then(function (all) {
      plan = all;
      dial = new Dial(byId('dial'));
      album = new Album(byId('book'));
      go(0);
      box.classList.add('is-open');
    }, function () { setTimeout(function () { watch.observe(box); }, 5000); });
  }, { rootMargin: '900px' }).observe(box);
})();
