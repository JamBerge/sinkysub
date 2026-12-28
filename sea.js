// The sea of the website, out of the game's own pictures: what swims, and the
// three places it swims in. waters.js says what lives where and how it moves,
// and hulls.js has the boats.
(function () {
  'use strict';
  // Everything is asked for by the mark this script itself was asked for with,
  // which tools/stampsite.py writes, so that no picture kept from before an
  // update is laid out by the numbers that came with it.
  var mark = new URL(document.currentScript.src).search;
  window.fresh = function (path) { return path + mark; };
  var SEA = window.SEA, HANGAR = window.HANGAR;
  if (!SEA || !HANGAR) return;
  // For somebody who has asked their device for less movement the dive waits,
  // because the whole sea goes by in it, and there is a button to set it going.
  // What only swims about where it is still does, or the page would look broken.
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stages = [];

  // ------------------------------------------------------------ the pictures

  var shelf = {};
  function fetchArt(path) {
    if (!shelf[path]) {
      shelf[path] = new Image();
      shelf[path].onload = function () { stages.forEach(function (stage) { stage.stale = true; }); wake(); };
      shelf[path].src = window.fresh(path + '.webp');
    }
    return shelf[path];
  }
  function art(name) { return fetchArt('sea/' + name); }
  // One that failed to come is asked for again.
  function askAgain(name) {
    var picture = shelf['sea/' + name];
    if (picture && picture.complete && !picture.naturalWidth) delete shelf['sea/' + name];
    return art(name);
  }
  function isHere(picture) { return picture.complete && picture.naturalWidth > 0; }

  function clamp(n, low, high) { return Math.max(low, Math.min(high, n)); }
  function mix(a, b, share) { return a + (b - a) * share; }
  function ease(n) { return n * n * (3 - 2 * n); }
  function between(low, high) { return low + Math.random() * (high - low); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  // The game's open water, from the surface down, with so much of a water's own
  // colour in it.
  var OPEN = [[95, 208, 220], [73, 160, 190], [45, 125, 165], [26, 97, 139]];
  function pour(pen, wash, share, x, y, wide, tall) {
    var fill = pen.createLinearGradient(0, y, 0, y + tall);
    OPEN.forEach(function (stop, n) {
      fill.addColorStop(n / 3, 'rgb(' + stop.map(function (c, i) {
        return Math.round(mix(c, wash[i], wash[3] * share));
      }).join() + ')');
    });
    pen.fillStyle = fill;
    pen.fillRect(x, y, wide, tall);
  }

  // -------------------------------------------------------------- the canvases

  // One clock for all of them. A canvas is only drawn while it can be seen,
  // and never faster than the screen.
  var clock = 0, last = 0, asked = false;
  function wake() {
    if (!asked) { asked = true; requestAnimationFrame(tick); }
  }
  function tick(now) {
    asked = false;
    var passed = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += passed;
    stages.forEach(function (stage) {
      if (!stage.isSeen || !(stage.isGoing || stage.stale)) return;
      show(stage, stage.isGoing ? passed : 0);
      if (stage.isGoing) wake();
    });
  }
  function show(stage, passed) {
    var pen = stage.pen, fine = stage.fine;
    stage.stale = false;
    pen.setTransform(fine, 0, 0, fine, 0, 0);
    pen.clearRect(0, 0, stage.wide, stage.tall);
    stage.draw(pen, passed, stage.wide, stage.tall);
  }
  function stand(canvas, draw, isWaiting) {
    var stage = { pen: canvas.getContext('2d'), draw: draw, isSeen: false, isGoing: !isWaiting, stale: true };
    function measure() {
      var box = canvas.getBoundingClientRect(), fine = Math.min(2, window.devicePixelRatio);
      var wide = Math.round(box.width * fine), tall = Math.round(box.height * fine);
      if (canvas.width === wide && canvas.height === tall && stage.fine) return;
      stage.fine = fine;
      stage.wide = box.width;
      stage.tall = box.height;
      // A new size wipes it, so it is drawn again before anybody sees it bare.
      canvas.width = wide;
      canvas.height = tall;
      if (stage.isSeen) show(stage, 0);
    }
    measure();
    new ResizeObserver(measure).observe(canvas);
    new IntersectionObserver(function (seen) {
      stage.isSeen = seen[seen.length - 1].isIntersecting;
      stage.stale = true;
      wake();
    }).observe(canvas);
    stages.push(stage);
    return stage;
  }

  // ----------------------------------------------------------------- a swimmer

  // A tail goes out to one side and back and then to the other. Everything
  // else goes round its pictures one way.
  var SWING = [0, 1, 2, 1, 0, 3, 4, 3];

  function Swimmer(kind, near) {
    var plan = this.plan = SEA.swimmers[kind];
    this.kind = kind;
    this.near = near;
    this.picture = art(plan.art);
    this.order = plan.count === 5 ? SWING : null;
    this.beats = this.order ? 8 : plan.count;
    this.hold = (plan.hold || 0.068) * between(0.9, 1.15);
    this.phase = between(0, 100);
    this.size = plan.scale ? plan.scale * mix(0.7, 1, near) : mix(0.55, 1.4, near);
    this.wide = plan.size[0] * this.size;
    this.tall = plan.size[1] * this.size;
    this.speed = (plan.speed || 1) * mix(0.75, 1.15, near);
    this.moves = plan.moves || [];
    this.x = this.y = 0;
    // The way it is going, 1 for right, and how far round it has turned.
    this.way = this.face = 1;
    this.surge = this.carried(clock).x;
  }
  // How far its own stroke has carried it by now, which is how a squid jets and
  // a turtle lifts on the stroke that does it.
  Swimmer.prototype.carried = function (time) {
    var beat = time / this.hold + this.phase, into = beat % this.beats;
    var by = { x: 0, y: 0, turn: 0 }, round = 0;
    this.moves.forEach(function (move) {
      var share = ease(clamp((into - move[0]) / (move[1] - move[0] + 1), 0, 1));
      by.x += move[2] * share;
      by.y -= move[3] * share;
      by.turn -= move[4] * share;
      round += move[2];
    });
    by.x += round * Math.floor(beat / this.beats);
    return by;
  };
  // On by so many points a second, and by its own stroke.
  Swimmer.prototype.swim = function (passed, pace) {
    var now = this.carried(clock).x;
    this.x += this.way * (pace * this.speed * passed + (now - this.surge) * this.size);
    this.surge = now;
  };
  Swimmer.prototype.paint = function (pen) {
    if (!isHere(this.picture)) return;
    var beat = Math.floor((clock / this.hold + this.phase) % this.beats);
    var cell = this.picture.naturalWidth / this.plan.count;
    var by = this.carried(clock);
    var bob = this.moves.length ? 0 : 3 * Math.sin(clock * 2.6 + this.phase);
    var face = this.face * (this.plan.backwards ? -1 : 1);
    pen.save();
    pen.translate(this.x, this.y + (by.y + bob) * this.size);
    // Never edge on: it is a picture, and has no front.
    pen.scale(Math.abs(face) < 0.25 ? (face < 0 ? -0.25 : 0.25) : face, 1);
    pen.rotate(by.turn);
    pen.globalAlpha *= mix(0.72, 1, this.near);
    pen.drawImage(this.picture, (this.order ? this.order[beat] : beat) * cell, 0, cell, this.picture.naturalHeight,
      -this.wide / 2, -this.tall / 2, this.wide, this.tall);
    pen.restore();
  };

  // -------------------------------------------------------------------- a boat

  // A hull as the game lays it: the outline and the screw, the paint that stands
  // still, and the part of it that moves.
  function Boat(at) {
    var hull = HANGAR.hulls[at];
    this.at = at;
    this.plan = hull.sheet;
    this.shell = fetchArt('hulls/shell');
    this.sheet = fetchArt('hulls/' + this.plan.name);
    // Until its sheet is here. The first of them is on the page as it opens, and
    // does without.
    this.stills = at && fetchArt('hulls');
    this.round = this.plan.steps.reduce(function (sum, step) { return sum + step[1]; }, 0);
  }
  // About the middle of the hull, `wide` points across.
  Boat.prototype.paint = function (pen, wide) {
    var plan = this.plan, sheet = this.sheet;
    pen.save();
    pen.scale(wide / 318, wide / 318);
    pen.translate(-159, -114);
    function lay(from, spot, x, y) {
      pen.drawImage(from, spot[0], spot[1], spot[2], spot[3], x, y, spot[2], spot[3]);
    }
    if (isHere(sheet) && isHere(this.shell)) {
      lay(this.shell, HANGAR.shell[[0, 1, 2, 1][Math.floor(clock / 0.11) % 4]], 0, 0);
      if (plan.coat) lay(sheet, plan.coat, 0, 0);
      if (plan.steps.length) {
        var left = clock * 1000 % this.round, step = 0;
        while (left >= plan.steps[step][1]) left -= plan.steps[step++][1];
        lay(sheet, plan.pictures[plan.steps[step][0]], plan.box[0] * 6, plan.box[1] * 6);
      }
    } else if (this.stills && isHere(this.stills)) {
      pen.drawImage(this.stills, this.at % 10 * 212, Math.floor(this.at / 10) * 152, 212, 152, 0, 0, 318, 228);
    }
    pen.restore();
  };

  // Bubbles, from a screw or a finger.
  function Bubbles() { this.all = []; }
  Bubbles.prototype.puff = function (x, y, count, wide) {
    for (var n = 0; n < count; n++) {
      this.all.push({
        x: x + between(-wide, wide), y: y + between(-wide, wide), born: clock, life: between(0.7, 1.5),
        back: between(6, 34), up: between(20, 62), size: between(4, 11),
      });
    }
  };
  Bubbles.prototype.paint = function (pen) {
    var picture = art('bubble-3');
    this.all = this.all.filter(function (one) { return clock - one.born < one.life; });
    if (!isHere(picture)) return;
    this.all.forEach(function (one) {
      var share = (clock - one.born) / one.life;
      pen.globalAlpha = 0.95 * (1 - share * share);
      pen.drawImage(picture, one.x - one.back * share - one.size / 2, one.y - one.up * share - one.size / 2,
        one.size, one.size);
    });
    pen.globalAlpha = 1;
  };

  // ----------------------------------------------------------- the top of the page

  function openReef(canvas) {
    var berth = document.getElementById('hero-berth');
    var boat = new Boat(0), bubbles = new Bubbles(), shoal = [], dip = 0, sinking = 0, next = 0;
    var visitors = ['turtle', 'eagle-ray', 'parrotfish', 'blue-tang', 'fish-b', 'seahorse', 'fish-tiny', 'churro'];
    function arrive(kind, wide, tall, isIn) {
      var one = new Swimmer(kind, kind === 'churro' ? 1 : Math.random());
      one.way = one.face = Math.random() < 0.5 ? 1 : -1;
      one.x = isIn ? between(0.04, 0.96) * wide : one.way > 0 ? -one.wide : wide + one.wide;
      one.y = between(0.2, 0.68) * tall;
      shoal.push(one);
    }
    // Four clownfish in a line, as they cross the game's title.
    function school(wide, tall) {
      var y = between(0.34, 0.6) * tall;
      for (var n = 0; n < 4; n++) {
        var one = new Swimmer('fish-a', 0.55);
        one.x = -one.wide * (1 + n * 1.15);
        one.y = y + (n % 2 ? 16 : -10) + n * 5;
        one.speed = 1;
        shoal.push(one);
      }
    }
    canvas.parentNode.addEventListener('pointerdown', function (event) {
      if (event.target.closest('a, button')) return;
      sinking = 170;
      var box = canvas.getBoundingClientRect();
      bubbles.puff(event.clientX - box.left, event.clientY - box.top, 6, 8);
    });
    stand(canvas, function (pen, passed, wide, tall) {
      if (!shoal.length) {
        visitors.slice(0, wide < 700 ? 4 : 7).forEach(function (kind) { arrive(kind, wide, tall, true); });
        next = clock + 5;
      }
      if (passed && clock > next) {
        next = clock + between(2.5, 5);
        if (Math.random() < 0.3) school(wide, tall);
        else if (shoal.length < (wide < 700 ? 6 : 11)) arrive(pick(visitors), wide, tall, false);
      }
      shoal = shoal.filter(function (one) {
        one.swim(passed, 34);
        return one.way > 0 ? one.x < wide + one.wide * 6 : one.x > -one.wide * 6;
      });
      shoal.sort(function (a, b) { return a.near - b.near; });
      shoal.forEach(function (one) { one.paint(pen); });

      // It floats up by itself, and a tap anywhere in the water sinks it.
      dip = Math.min(60, dip + sinking * passed);
      sinking = Math.max(0, sinking - 420 * passed);
      dip = Math.max(0, dip - 34 * passed);
      var outer = canvas.getBoundingClientRect(), box = berth.getBoundingClientRect();
      var x = box.left - outer.left + box.width / 2;
      var y = box.top - outer.top + box.height / 2 + dip + 5 * Math.sin(clock * 2);
      if (passed && Math.random() < passed * (sinking ? 26 : 3)) bubbles.puff(x - box.width * 0.42, y + 4, 1, 4);
      bubbles.paint(pen);
      pen.save();
      pen.translate(x, y);
      pen.rotate(clamp(sinking / 900, 0, 0.16));
      boat.paint(pen, box.width);
      pen.restore();
    });
  }

  // ---------------------------------------------------------- the twelve waters

  // Points of the game from the top of the view to the bottom of the sand, and
  // what goes by in it, as the game has it: the rock and the columns at full
  // speed, and what is behind them slower the further off it is.
  var VIEW = 620, SPEED = 150, FAR = 0.08, MIDDLE = 0.24, FLOOR = 0.46;
  var ROOF_WIDE = 504, FLOOR_WIDE = 432, SCENE_TALL = 852;
  // Where the two gaps are, how tall each is, and where it leaves for the next.
  var GAPS = [330, 670], GAP = 206, FAR_ENOUGH = 860;
  // How fast the water goes by whoever is swimming in it.
  var DRIFT = 45;
  // One water at a time: fifty metres of it, two gaps to go through, and a bank
  // of bubbles into the next. Where things are is told by how far the boat has
  // come since it got here, so it is the same water however wide the window is.
  function openWaters(canvas) {
    var waters = SEA.waters, boat = new Boat(0), bubbles = new Bubbles(), bank = [];
    var at = 0, wanted = null, shut = 0, gone, columns, life, nextLife;
    var depth = document.getElementById('dive-depth'), name = document.getElementById('dive-name');
    var words = document.getElementById('dive-words'), hold = document.getElementById('dive-hold');
    var buttons = Array.prototype.slice.call(document.querySelectorAll('#dive-bands button'));
    var row = document.getElementById('dive-bands'), touched = 0;

    function ask(water) {
      ['far-' + water.scene, 'middle-' + water.scene, water.roof, water.floor, water.up, water.down].forEach(askAgain);
      if (water.hangs) askAgain(water.hangs);
      water.fish.concat(water.big).forEach(function (kind) { askAgain(SEA.swimmers[kind].art); });
    }
    function enter(next) {
      at = next;
      wanted = null;
      // Held still, it is a picture with a gap in it and not one without.
      gone = stage.isGoing ? 0 : 190;
      var line = between(240, 384);
      columns = GAPS.map(function (x, n) {
        return { x: x, y: n ? clamp(line + pick([-1, 1]) * between(60, 125), 232, 392) : line };
      });
      life = [];
      nextLife = 0;
      ask(waters[at]);
      ask(waters[(at + 1) % 12]);
    }
    // Which water it is, said as soon as the boat is on its way there.
    function tellOf(next) {
      name.textContent = waters[next].name;
      words.textContent = buttons[next].dataset.words;
      buttons.forEach(function (button, n) {
        if (n === next) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
      // Its button in view, without moving the page, and not while somebody is
      // looking along the row.
      if (Date.now() - touched < 12000) return;
      var spot = buttons[next].parentNode;
      row.scrollTo({ left: spot.offsetLeft - (row.clientWidth - spot.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
    }
    ['pointerdown', 'wheel'].forEach(function (what) {
      row.addEventListener(what, function () { touched = Date.now(); }, { passive: true });
    });
    function rise(low, high) {
      return { x: Math.random(), y: between(low, high), round: 8 + 40 * Math.pow(Math.random(), 2), up: between(1000, 1400) };
    }
    function leave(next) {
      if (wanted === null) bank = Array.from({ length: 90 }, function () { return rise(10, 420); });
      wanted = next;
      ask(waters[next]);
      tellOf(next);
    }
    buttons.forEach(function (button, n) {
      button.addEventListener('click', function () {
        touched = 0;
        if (stage.isGoing) {
          leave(n);
        } else {
          tellOf(n);
          enter(n);
        }
        stage.stale = true;
        wake();
      });
    });
    // Whatever failed to come is left out, and doesn't hold up the rest.
    function isReady(water) {
      return ['far-' + water.scene, 'middle-' + water.scene, water.roof, water.floor, water.up, water.down, water.hangs]
        .every(function (one) { return !one || art(one).complete; });
    }
    // The first water is asked for a little before anybody gets to it.
    new IntersectionObserver(function (seen, watch) {
      if (!seen[seen.length - 1].isIntersecting) return;
      watch.disconnect();
      ask(waters[0]);
    }, { rootMargin: '900px' }).observe(canvas);

    // The line the boat takes: level through each gap, and an easy curve from
    // one to the next.
    function height(x) {
      var from = { x: -120, y: 300 }, to = null;
      columns.forEach(function (one) {
        if (one.x <= x) from = one;
        else to = to || one;
      });
      if (!to) return from.y;
      return mix(from.y, to.y, ease(clamp((x - from.x - 80) / (to.x - from.x - 160), 0, 1)));
    }

    // A picture that goes on for ever, and how fast it goes by.
    function strip(pen, across, name, pace, wide, y, tall) {
      var picture = art(name);
      if (!isHere(picture)) return;
      for (var x = -(gone * pace + 210) % wide; x < across; x += wide) pen.drawImage(picture, x, y, wide + 0.6, tall);
    }
    // A bubble of any size: the pictures of them are all small ones.
    function blow(pen, x, y, round) {
      pen.beginPath();
      pen.arc(x, y, round, 0, 7);
      pen.fillStyle = 'rgba(150,226,245,.3)';
      pen.fill();
      pen.lineWidth = 1.5 + round * 0.06;
      pen.strokeStyle = 'rgba(214,246,255,.8)';
      pen.stroke();
      pen.beginPath();
      pen.arc(x, y, round * 0.68, 3.4, 4.5);
      pen.lineWidth = 1.5 + round * 0.12;
      pen.lineCap = 'round';
      pen.strokeStyle = 'rgba(255,255,255,.95)';
      pen.stroke();
    }
    // One picture at its own size, of which the page has two pixels to a point.
    function put(pen, picture, x, y, by) {
      var w = picture.naturalWidth / 2, h = picture.naturalHeight / 2;
      pen.drawImage(picture, x - w / 2, y - h * by, w, h);
    }

    var stage = stand(canvas, function (pen, passed, wide, tall) {
      var scale = tall / VIEW, across = wide / scale, boatX = clamp(across * 0.3, 96, 380);
      pen.save();
      pen.scale(scale, scale);
      if (!columns) {
        tellOf(wanted || 0);
        enter(wanted || 0);
      }

      // The boat waits where it is for the first of it to come.
      if (isReady(waters[at])) gone += SPEED * passed;
      if (passed && gone >= FAR_ENOUGH && wanted === null) leave((at + 1) % 12);
      shut = clamp(shut + (wanted !== null ? 2 : -1.6) * passed, 0, 1);
      if (wanted !== null && shut === 1) {
        if (isReady(waters[wanted])) enter(wanted);
        // On a slow line the bubbles go on until it is here.
        else if (Math.random() < 60 * passed) bank.push(rise(40, 60));
      }

      var here = waters[at];
      pour(pen, here.wash, 0.92, 0, 0, across, VIEW);
      strip(pen, across, 'far-' + here.scene, FAR, 1200, VIEW - SCENE_TALL, SCENE_TALL);
      strip(pen, across, 'middle-' + here.scene, MIDDLE, 864, VIEW - SCENE_TALL, SCENE_TALL);
      strip(pen, across, here.floor, FLOOR, FLOOR_WIDE, VIEW - 112, 112);

      // What lives here, coming and going.
      if (!nextLife) {
        for (var n = 0; n < 6; n++) hatch(across, between(0.1, 0.95) * across);
        nextLife = clock + 0.8;
      }
      if (passed && clock > nextLife && life.length < 12) {
        hatch(across);
        nextLife = clock + between(0.7, 1.9);
      }
      life = life.filter(function (one) {
        one.swim(passed, one.pace);
        one.x -= DRIFT * passed;
        return one.x > -one.wide * 1.1 && one.x < across + one.wide * 2.5;
      });
      life.sort(function (a, b) { return a.near - b.near; });
      life.forEach(function (one) { one.paint(pen); });

      columns.forEach(function (one, n) {
        var x = one.x - gone + boatX, up = art(here.up), down = art(here.down), end = here.hangs && art(here.hangs);
        // The rigs stand one leg at a time, from the roof and then the floor.
        if (isHere(down) && !(here.weaves && n)) put(pen, down, x, one.y - GAP / 2, 1);
        if (isHere(up) && !(here.weaves && !n)) put(pen, up, x, one.y + GAP / 2, 0);
        // A mine on the end of either chain, a little way into it.
        if (end && isHere(end)) {
          put(pen, end, x, one.y - GAP / 2 - 20, 0.5);
          put(pen, end, x, one.y + GAP / 2 + 20, 0.5);
        }
      });
      strip(pen, across, here.roof, 1, ROOF_WIDE, -56, 168);

      var y = height(gone) + 5 * Math.sin(clock * 2.3), slope = (height(gone + 12) - height(gone - 12)) / 24;
      if (passed && Math.random() < passed * (slope > 0.05 ? 16 : 3)) bubbles.puff(boatX - 36, y + 4, 1, 4);
      bubbles.paint(pen);
      pen.save();
      pen.translate(boatX, y);
      pen.rotate(clamp(slope * 0.5, -0.2, 0.2));
      boat.paint(pen, 84);
      pen.restore();

      // Where the light doesn't reach, the boat's own lamp does.
      if (here.dark > 0.05) {
        var lamp = pen.createRadialGradient(boatX + 70, y, 40, boatX + 70, y, mix(620, 330, here.dark));
        lamp.addColorStop(0, 'rgba(2,8,22,0)');
        lamp.addColorStop(0.45, 'rgba(2,8,22,' + 0.3 * here.dark + ')');
        lamp.addColorStop(1, 'rgba(2,8,22,' + (here.dark > 0.9 ? 0.88 : here.dark * 0.62) + ')');
        pen.fillStyle = lamp;
        pen.fillRect(0, 0, across, VIEW);
      }
      if (shut || bank.length) {
        pen.fillStyle = 'rgba(20,122,156,' + ease(shut) + ')';
        pen.fillRect(0, 0, across, VIEW);
        // Up past the window while it closes, and on up while it opens again.
        bank = bank.filter(function (one) {
          one.y -= one.up * passed;
          blow(pen, one.x * across, VIEW + one.y, one.round);
          return VIEW + one.y > -one.round;
        });
      }
      pen.restore();
      var shown = Math.floor(here.from + 50 * Math.min(1, gone / FAR_ENOUGH)) + '';
      if (depth.textContent !== shown) depth.textContent = shown;
    }, calm);

    function hatch(across, x) {
      var here = waters[at], kind = pick(Math.random() < 0.55 ? here.big : here.fish);
      // The dog turns up in every water, just not very often, and there is only
      // the one of him.
      while (kind === 'churro' && (Math.random() < 0.6 || life.some(function (one) { return one.kind === kind; }))) {
        kind = pick(here.big.concat(here.fish));
      }
      var one = new Swimmer(kind, Math.random());
      // One going the boat's way comes in from behind it, and has to be quicker
      // than the water is going by.
      one.way = one.face = Math.random() < 0.62 ? -1 : 1;
      one.pace = one.way > 0 ? (DRIFT + between(22, 50)) / one.speed : 30;
      one.x = x === undefined ? (one.way > 0 ? -one.wide : across + one.wide) : x;
      one.y = between(150, VIEW - 130);
      life.push(one);
    }

    function tell() {
      hold.setAttribute('aria-label', stage.isGoing ? 'Pause the dive' : 'Start the dive');
      hold.classList.toggle('is-held', !stage.isGoing);
    }
    hold.addEventListener('click', function () {
      stage.isGoing = !stage.isGoing;
      // Nobody is left looking at the bubbles between two waters.
      if (!stage.isGoing) {
        if (wanted !== null) enter(wanted);
        shut = 0;
        bank = [];
        stage.stale = true;
      }
      tell();
      wake();
    });
    tell();
    // Whichever boat is picked in the Hangar is the one that dives.
    window.addEventListener('hull', function (event) { boat = new Boat(event.detail); stage.stale = true; wake(); });
  }

  // ---------------------------------------------------------------- the aquarium

  // What is in one, and what stands on the sand: where, across the tank, and how
  // far down.
  var TANK = ['turtle', 'octopus', 'churro', 'seahorse', 'fish-a', 'fish-a', 'blue-tang', 'garibaldi',
    'parrotfish', 'moonjelly', 'eagle-ray', 'fish-b'];
  var GARDEN = [['ribbons', 0.07, 6], ['castle', 0.2, 2], ['anemone', 0.34, 14], ['chest', 0.5, 10],
    ['fan', 0.63, 0], ['clam', 0.71, 15], ['arch', 0.85, 4], ['tubes', 0.96, 8]];
  var TANK_BOATS = ['GUMBALL', 'SNOW GLOBE'];
  // The one in the middle of the page is so deep, in points. A tall one stands
  // on either side of a wide screen, with less in it, and what it is as deep as
  // and what stands on its sand is said for each.
  var TANK_VIEW = 400;
  var TALL_TANKS = {
    'aquarium-left': { view: 700, garden: [['ribbons', 0.16, 6], ['arch', 0.6, 4]],
      kinds: ['turtle', 'moonjelly', 'seahorse', 'fish-a', 'blue-tang'], boats: [] },
    'aquarium-right': { view: 556, garden: [['chest', 0.32, 10], ['fan', 0.82, 0]],
      kinds: ['octopus', 'garibaldi', 'parrotfish', 'fish-b', 'seahorse'], boats: ['GUMBALL'] },
  };
  // They all have the same water in them.
  var scene = 0;

  function openTank(canvas, plan) {
    var view = plan ? plan.view : TANK_VIEW, garden = plan ? plan.garden : GARDEN;
    var food = [], swimmers = null, bubbles = new Bubbles();

    function settle(across) {
      var few = across < 520;
      swimmers = (plan ? plan.kinds : TANK.slice(0, few ? 8 : TANK.length)).map(function (kind) {
        return new Swimmer(kind, between(0.35, 1));
      });
      (plan ? plan.boats : TANK_BOATS.slice(0, few ? 1 : 2)).forEach(function (name) {
        var at = HANGAR.hulls.findIndex(function (hull) { return hull.name === name; });
        if (at < 0) return;
        swimmers.push({ boat: new Boat(at), wide: 82, speed: 0.55, near: 1 });
      });
      swimmers.forEach(function (one) {
        one.x = between(0.08, 0.92) * across;
        one.y = between(70, view - 110);
        one.way = one.face = Math.random() < 0.5 ? 1 : -1;
        one.speed = Math.min(one.speed, 1.1);
        one.sink = one.turned = 0;
        roam(one, across);
      });
    }
    function roam(one, across) {
      // Somewhere well along from here, and only so far up or down on the way.
      var x = between(0.05, 0.95) * across, least = Math.min(130, across * 0.4);
      if (Math.abs(x - one.x) < least) {
        x = clamp(one.x + (one.x < across / 2 ? 1.5 : -1.5) * least, 0.05 * across, 0.95 * across);
      }
      one.to = { x: x, y: clamp(one.y + between(-90, 90), 56, view - 96) };
      one.until = clock + between(3, 9);
    }
    function feed(x) {
      for (var n = 0; n < 9; n++) {
        food.push({ x: x + between(-34, 34), y: between(-30, 14), fall: between(24, 40), phase: between(0, 6) });
      }
    }
    canvas.addEventListener('pointerdown', function (event) {
      var box = canvas.getBoundingClientRect();
      feed((event.clientX - box.left) / box.height * view);
    });
    document.getElementById('tank-feed').addEventListener('click', function () {
      // Nothing sinks in a tank that is off the screen, so it would all be waiting.
      if (plan && !stage.isSeen) return;
      var box = canvas.getBoundingClientRect();
      feed(between(0.25, 0.75) * box.width / box.height * view);
    });
    window.addEventListener('water', dress);
    function dress() {
      var here = SEA.waters[scene];
      [here.floor, 'far-' + here.scene].forEach(art);
    }
    dress();

    function lead(one, passed, across) {
      var target = one.to, hungry = null, near = 260;
      if (!one.boat) food.forEach(function (flake) {
        var off = Math.hypot(flake.x - one.x, flake.y - one.y);
        if (flake.y > 20 && off < near) { near = off; hungry = flake; }
      });
      if (hungry) target = hungry;
      else if (clock > one.until || Math.abs(target.x - one.x) < 24) roam(one, across);
      var aside = target.x - one.x;
      // It turns round before it goes the other way, but not for a hair, and not
      // again straight after.
      if (Math.abs(aside) > 18 && aside * one.way < 0 && clock - one.turned > 0.9) {
        one.way = -one.way;
        one.turned = clock;
      }
      one.face += clamp(one.way - one.face, -5 * passed, 5 * passed);
      var pace = (hungry ? 74 : 26) * clamp(Math.abs(one.face), 0.2, 1);
      if (one.boat) one.x += one.way * pace * one.speed * passed;
      else one.swim(passed, pace);
      var climb = clamp((target.y - one.y) * 0.9, -34, 34) * (hungry ? 1.7 : 0.6);
      one.sink += (climb - one.sink) * Math.min(1, 3 * passed);
      one.y = clamp(one.y + one.sink * passed, 40, view - 62);
      one.x = clamp(one.x, 10, across - 10);
      if (hungry && near < Math.max(16, one.wide * 0.4)) {
        food.splice(food.indexOf(hungry), 1);
        bubbles.puff(hungry.x, hungry.y, 1, 2);
      }
    }

    var stage = stand(canvas, function (pen, passed, wide, tall) {
      var scale = tall / view, across = wide / scale, here = SEA.waters[scene];
      if (!swimmers) settle(across);
      pen.save();
      pen.scale(scale, scale);
      pour(pen, here.wash, 0.7, 0, 0, across, view);
      var back = art('far-' + here.scene), sand = art(here.floor);
      var broad = Math.max(across, plan ? view * 600 / 426 : 760), high = broad * 426 / 600;
      if (isHere(back)) pen.drawImage(back, (across - broad) / 2, view - high, broad, high);
      if (isHere(sand)) {
        for (var x = -120; x < across; x += FLOOR_WIDE) pen.drawImage(sand, x, view - 98, FLOOR_WIDE + 0.6, 112);
      }
      garden.forEach(function (thing, n) {
        if (!plan && across < 520 && n % 2 === 0) return;
        var picture = art('garden-' + thing[0]);
        if (!isHere(picture)) return;
        var w = picture.naturalWidth / 2, h = picture.naturalHeight / 2;
        pen.drawImage(picture, thing[1] * across - w / 2, view - h - 22 + thing[2], w, h);
      });
      swimmers.sort(function (a, b) { return a.near - b.near; });
      swimmers.forEach(function (one) {
        if (passed) lead(one, passed, across);
        if (!one.boat) { one.paint(pen); return; }
        pen.save();
        pen.translate(one.x, one.y + 3 * Math.sin(clock * 2 + one.wide));
        pen.scale(Math.abs(one.face) < 0.25 ? (one.face < 0 ? -0.25 : 0.25) : one.face, 1);
        one.boat.paint(pen, one.wide);
        pen.restore();
      });
      food = food.filter(function (flake) {
        flake.y += flake.fall * passed;
        flake.x += 9 * Math.sin(clock * 2 + flake.phase) * passed;
        pen.fillStyle = '#F6A23C';
        pen.strokeStyle = '#5B2A12';
        pen.lineWidth = 1.2;
        pen.beginPath();
        pen.ellipse(flake.x, flake.y, 4, 2.6, clock + flake.phase, 0, 7);
        pen.fill();
        pen.stroke();
        return flake.y < view - 26;
      });
      if (passed && Math.random() < passed * 1.4) bubbles.puff(0.5 * across, view - 70, 1, 12);
      bubbles.paint(pen);
      pen.restore();
    });
  }

  window.Boat = Boat;
  window.SWING = SWING;
  window.standCanvas = stand;
  window.Bubbles = Bubbles;
  window.Swimmer = Swimmer;
  window.pourSea = pour;
  window.fetchArt = fetchArt;
  window.tallTank = function (canvas, name) { openTank(canvas, TALL_TANKS[name]); };
  openReef(document.getElementById('reef-life'));
  openWaters(document.getElementById('dive'));
  openTank(document.getElementById('tank'));
  document.getElementById('tank-water').addEventListener('click', function () {
    scene = (scene + 1) % 12;
    document.getElementById('tank-name').textContent = SEA.waters[scene].name;
    window.dispatchEvent(new Event('water'));
  });
})();
