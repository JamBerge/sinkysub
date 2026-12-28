// The rooms behind the game's menus, with everything in them that answers a
// tap. tools/siteart.py writes each one: its pictures on one sheet, and beside
// it where they go and how each thing moves, which is done here as the game
// does it. How many of its own units a room is across and down is in there too.
// The spaces between them are written the same way, by tools/sitedecks.py.
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // What is over what in one thing: what is open is behind what comes out of it.
  // Each thing is over the one before it, ten at a time, an open drawer is over
  // all of them, and every light is over that.
  var DEPTH = { inside: 0, blink: 5, front: 6 }, OPEN = 5000;
  // Who comes to the glass when it is tapped.
  var GUESTS = ['octopus', 'turtle', 'seahorse', 'churro', 'dolphin', 'otter'];

  function units(n) { return 'calc(' + n + ' * var(--u))'; }
  function later(seconds, then) { setTimeout(then, seconds * 1000); }
  function show(piece, isShown) { if (piece) piece.style.visibility = isShown ? 'visible' : 'hidden'; }

  // A piece of a room's sheet, which has two pixels to a unit, and the point of
  // the room it turns about.
  function lay(room, picture, about) {
    var piece = document.createElement('i'), sheet = room.plan.sheet, spot = picture.art;
    piece.style.cssText = 'left:' + units(picture.at[0]) + ';top:' + units(picture.at[1]) +
      ';width:' + units(picture.size[0]) + ';height:' + units(picture.size[1]) +
      ';background-image:url(' + window.fresh('rooms/' + room.name + '.webp') + ');background-size:' + units(sheet[0] / 2) + ' ' +
      units(sheet[1] / 2) + ';background-position:' + units(-spot[0] / 2) + ' ' + units(-spot[1] / 2) +
      ';transform-origin:' + units(about[0] - picture.at[0]) + ' ' + units(about[1] - picture.at[1]);
    return piece;
  }
  // A lamp's glow, a spark along a pipe: a picture of a light, laid on as light.
  function light(name, x, y, wide, tall) {
    var glow = document.createElement('i');
    glow.className = 'light';
    glow.style.cssText = 'left:' + units(x - wide / 2) + ';top:' + units(y - tall / 2) + ';width:' + units(wide) +
      ';height:' + units(tall) + ';background-image:url(' + window.fresh('sea/' + name + '.webp') + ')';
    return glow;
  }

  function Thing(plan, room, at) {
    this.plan = plan;
    this.room = room;
    this.level = 10 * (at + 1);
    this.pieces = [];
    this.box = document.createElement('div');
    this.box.className = 'thing';
    var isDrawer = plan.move === 'drawer';
    var foot = plan.size && [plan.at[0] + plan.size[0] / 2, plan.at[1] + plan.size[1]];
    this.about = plan.pivot || (plan.move === 'hop' && foot) || (plan.size &&
      [plan.at[0] + plan.size[0] / 2, plan.at[1] + plan.size[1] / 2]) || plan.at;
    this.body = plan.art && this.stand(plan, isDrawer ? 6 : 2);
    this.poses = {};
    if (plan.reach) this.openScope();
    for (var name in plan.poses || {}) {
      var isHand = /sweep$/.test(name);
      var pose = this.poses[name] = isHand ? this.hand(plan.poses[name]) : this.stand(plan.poses[name], name in DEPTH ? DEPTH[name] : 3);
      show(pose, name === 'front' || name === 'sweep');
    }
    this.pops = plan.pops && this.stand(plan.pops, 4);
    show(this.pops, false);
    if (plan.bulb && this.body) {
      // A bulb swings with its lamp, and so does the pool of light under it.
      var bulb = [plan.bulb[0] - plan.at[0], plan.bulb[1] - plan.at[1]];
      this.glow = light('room-glow', bulb[0], bulb[1], 61, 45);
      this.body.append(this.glow, light('room-pool', bulb[0], bulb[1] + 37, 81, 27));
    } else if (plan.light) {
      this.glow = light('room-glow', plan.light[0], plan.light[1], 61 * plan.light[2] / 12, 45 * plan.light[2] / 12);
      this.box.append(this.glow);
    }
    if (plan.move === 'glow') show(this.poses.lit, true);
    this.pushes = [];
    this.turned = 0;
    this.phase = Math.random() * 100;
    room.box.append(this.box);
  }
  Thing.prototype.stand = function (picture, depth) {
    var piece = lay(this.room, picture, this.about);
    this.pieces.push([piece, depth]);
    piece.style.zIndex = this.level + depth;
    this.box.append(piece);
    return piece;
  };
  Thing.prototype.lift = function (by) {
    var level = this.level;
    this.pieces.forEach(function (one) { one[0].style.zIndex = level + one[1] + by; });
  };

  // The radar. Its hand goes round inside its own face, there is a green one and
  // an amber one, and a ping goes out from the middle and finds something.
  Thing.prototype.openScope = function () {
    var plan = this.plan, scope = this.scope = document.createElement('i');
    scope.style.cssText = 'overflow:hidden;left:' + units(plan.at[0]) + ';top:' + units(plan.at[1]) + ';width:' +
      units(plan.size[0]) + ';height:' + units(plan.size[1]) + ';z-index:' + (this.level + 4);
    this.box.append(scope);
    this.room.radar = this;
  };
  Thing.prototype.hand = function (picture) {
    var from = this.plan.at, about = this.about;
    function inside(spot) { return [spot[0] - from[0], spot[1] - from[1]]; }
    var hand = lay(this.room, { art: picture.art, size: picture.size, at: inside(picture.at) }, inside(about));
    this.scope.append(hand);
    if (!calm) hand.animate([{ transform: 'none' }, { transform: 'rotate(360deg)' }], { duration: 10000, iterations: Infinity });
    return hand;
  };
  Thing.prototype.turn = function (isAmber) {
    this.isAmber = isAmber;
    show(this.body, !isAmber);
    show(this.poses.sweep, !isAmber);
    show(this.poses.amber, isAmber);
    show(this.poses['amber-sweep'], isAmber);
  };
  Thing.prototype.ping = function () {
    var plan = this.plan, scope = this.scope, tone = this.isAmber ? '255,196,84' : '128,255,176';
    function mark(x, y, round, look, frames, timing) {
      var one = document.createElement('i');
      one.style.cssText = 'border-radius:50%;box-sizing:border-box;left:' + units(x - round) + ';top:' + units(y - round) +
        ';width:' + units(2 * round) + ';height:' + units(2 * round) + ';' + look;
      scope.append(one);
      one.animate(frames, Object.assign({ fill: 'both' }, timing)).onfinish = function () { one.remove(); };
    }
    var x = this.about[0] - plan.at[0], y = this.about[1] - plan.at[1];
    for (var n = 0; n < 3; n++) {
      mark(x, y, plan.reach, 'border:' + units(1.5) + ' solid rgb(' + tone + ')',
        [{ transform: 'scale(.1)', opacity: 0.9 }, { transform: 'none', opacity: 0 }], { duration: 1200, delay: 260 * n, easing: 'ease-out' });
    }
    for (var found = 1 + Math.floor(Math.random() * 3); found; found--) {
      var way = 0.3 + Math.random() * 2.5, far = plan.reach * (0.3 + Math.random() * 0.48);
      mark(x + far * Math.cos(way), y - far * Math.sin(way), 3.5, 'background:rgb(' + tone + ');box-shadow:0 0 ' + units(5) + ' rgb(' + tone + ')',
        [{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 0 }], { duration: 2400, delay: far * 14 });
    }
  };
  // How far off a finger is: from the middle of it if it is on it, and more than
  // any of those if it is only beside it.
  Thing.prototype.missed = function (x, y) {
    var t = this.plan.touch;
    if (x >= t[0] && x <= t[0] + t[2] && y >= t[1] && y <= t[1] + t[3]) {
      return Math.hypot(x - t[0] - t[2] / 2, y - t[1] - t[3] / 2);
    }
    var off = Math.hypot(Math.max(t[0] - x, 0, x - t[0] - t[2]), Math.max(t[1] - y, 0, y - t[1] - t[3]));
    return off < 9 ? 1000 + off : Infinity;
  };
  Thing.prototype.isAlive = function () {
    var plan = this.plan;
    return plan.move === 'swing' || plan.move === 'needle' ||
      (plan.move === 'spin' && (plan.every > 0 || this.pushes.length));
  };
  // Where whatever is never still, or not yet, has got to.
  Thing.prototype.go = function (time) {
    var plan = this.plan, angle, since;
    if (plan.move === 'swing') {
      this.pushes = this.pushes.filter(function (push) { return time - push.at < 7; });
      angle = calm ? 0 : (plan.sway || 0) * Math.sin(2 * Math.PI * (time + this.phase) / (3.9 + this.phase % 1));
      this.pushes.forEach(function (push) {
        since = time - push.at;
        angle += push.by * Math.sin(2 * Math.PI * since / 1.55) * Math.exp(-since / 1.7);
      });
      angle = -24 * Math.tanh(angle / 24);
    } else if (plan.move === 'needle') {
      var slow = time + this.phase, push = this.pushes[this.pushes.length - 1];
      angle = calm ? 0 : (plan.sway || 0) * (0.65 * Math.sin(slow * 0.9) + 0.35 * Math.sin(slow * 2.3));
      if (push) {
        since = time - push.at;
        var back = Math.min(1, Math.max(0, (since - 1) / 1.1));
        angle += push.by * (1 - Math.pow(1 - Math.min(1, since / 0.35), 3)) * (1 - back * back * (3 - 2 * back)) +
          5 * Math.sin(since * 38) * Math.exp(-since * 2.4);
        if (since > 3) this.pushes = [];
      }
    } else {
      var round = calm || !plan.every ? 0 : time / plan.every, self = this;
      this.pushes = this.pushes.filter(function (one) {
        if (time - one.at <= 12) return true;
        self.turned += one.by;
        return false;
      });
      this.pushes.forEach(function (one) { round += one.by * (1 - Math.exp(-(time - one.at) / 1.4)); });
      round = (round + this.turned) % 1;
      angle = 360 * round;
    }
    if (this.body) this.body.style.transform = 'rotate(' + angle + 'deg)';
  };
  Thing.prototype.pose = function (pose) {
    if (pose === this.posed) return;
    this.posed = pose;
    for (var name in this.poses) show(this.poses[name], name === pose);
    show(this.body, !(pose in this.poses));
  };
  Thing.prototype.push = function (by) {
    if (this.pushes.length > 7) this.pushes.shift();
    this.pushes.push({ at: performance.now() / 1000, by: by });
  };

  Thing.prototype.answer = function (x, y) {
    var plan = this.plan, self = this, body = this.body;
    function by(dx, dy) { return 'translate(' + units(dx) + ',' + units(dy) + ')'; }
    function move(piece, frames, time, more) {
      return piece && piece.animate(frames, Object.assign({ duration: time * 1000, easing: 'ease-out' }, more));
    }
    // One of these is let finish before it goes again.
    if (this.moving && this.moving.playState === 'running') return;
    if (plan.move === 'swing') {
      this.push(x < plan.touch[0] + plan.touch[2] / 2 ? 21 : -21);
    } else if (plan.move === 'spin') {
      this.push(4);
    } else if (plan.move === 'needle') {
      this.pushes = [];
      this.push(plan.far);
    } else if (plan.move === 'press') {
      var lit = this.poses[this.isAmber ? 'amber-lit' : 'lit'];
      [body, lit].forEach(function (piece) {
        move(piece, [{ transform: 'none' }, { transform: by(plan.by[0], plan.by[1]), offset: 0.2 },
          { transform: by(plan.by[0], plan.by[1]), offset: 0.45 }, { transform: 'none' }], 0.29);
      });
      if (lit) {
        show(lit, true);
        move(lit, [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], 0.65);
        clearTimeout(this.dark);
        this.dark = setTimeout(function () {
          show(self.poses.lit, false);
          show(self.poses['amber-lit'], false);
        }, 640);
      }
    } else if (plan.move === 'flip') {
      this.isOn = !this.isOn;
      show(body, !this.isOn);
      show(this.poses.on, this.isOn);
    } else if (plan.move === 'glow') {
      [this.poses.lit, this.glow].forEach(function (piece) {
        move(piece, [{ opacity: 1 }, { opacity: 0.1 }, { opacity: 0.9 }, { opacity: 0 }, { opacity: 0.5 }, { opacity: 0 },
          { opacity: 1 }], 0.9, { easing: 'steps(6)' });
      });
    } else if (plan.move === 'hop' || plan.move === 'puff') {
      if (plan.move === 'puff') this.puff();
      else this.moving = move(body, [{ transform: 'none' }, { transform: 'scale(1.1,.9)', offset: 0.1 },
        { transform: by(0, -13) + ' scale(.93,1.07)', offset: 0.4 }, { transform: 'none', offset: 0.68 },
        { transform: 'scale(1.12,.88)', offset: 0.78 }, { transform: 'scale(.97,1.03)', offset: 0.9 },
        { transform: 'none' }], 0.55);
    } else if (plan.move === 'rock') {
      var out = this.poses.out, still = out ? 1.2 : 0.12, all = 0.57 + still;
      show(out, true);
      if (out) show(body, false);
      this.moving = move(out || body, [{ transform: 'none' }, { transform: 'rotate(' + plan.far + 'deg)', offset: 0.22 / all },
        { transform: 'rotate(' + plan.far + 'deg)', offset: (0.22 + still) / all, easing: 'ease-in' },
        { transform: 'none', offset: (0.42 + still) / all },
        { transform: 'rotate(' + plan.far * 0.16 + 'deg)', offset: (0.49 + still) / all }, { transform: 'none' }], all);
      if (out) later(all, function () { show(out, false); show(body, true); });
    } else if (plan.move === 'flutter') {
      this.moving = move(body, [{ transform: 'none' }, { transform: 'perspective(400px) rotateX(24deg) skewX(3deg)' },
        { transform: 'perspective(400px) rotateX(34deg) skewX(-3deg)' }, { transform: 'perspective(400px) rotateX(18deg) skewX(2deg)' },
        { transform: 'none' }], 1.1, { easing: 'ease-in-out' });
    } else if (plan.move === 'flow') {
      this.flow(x, y);
    } else if (!this.isBusy) {
      this.isBusy = true;
      if (plan.move === 'play') this.play(0);
      else this.open(plan.move === 'drawer', by, move);
    }
    var radar = this.room.radar;
    if (radar && plan.turns) radar.turn(this.isOn);
    if (radar && plan.pings) radar.ping();
  };
  // A drawer slides out, a lid goes up or a door opens, somebody looks out of
  // it, and it shuts by itself.
  Thing.prototype.open = function (isDrawer, by, move) {
    var self = this, plan = this.plan, body = this.body, open = this.poses.open, shut = isDrawer ? 2 : 2.1;
    show(this.poses.inside, true);
    if (isDrawer) this.lift(OPEN);
    if (open) {
      show(body, false);
      show(open, true);
    } else {
      var far = isDrawer ? by(plan.by[0], plan.by[1]) + ' scale(1.04)' : 'rotate(' + plan.far + 'deg)', all = shut + 0.17;
      move(body, [{ transform: 'none' }, { transform: far, offset: 0.22 / all },
        { transform: far, offset: shut / all, easing: 'ease-in' }, { transform: 'none' }], all);
    }
    later(isDrawer ? 0.1 : 0.16, function () {
      show(self.pops, true);
      var front = plan.poses.front || plan;
      var under = by(0, Math.max(0, front.at[1] + 2 - plan.pops.at[1]));
      if (plan.glows) move(self.pops, [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.92 }, { opacity: 0 }], 1.9);
      else move(self.pops, [{ transform: under }, { transform: 'none', offset: 0.11 },
        { transform: 'none', offset: 0.9, easing: 'ease-in' }, { transform: under }], 1.83);
      later(plan.glows ? 1.88 : 1.81, function () { show(self.pops, false); });
      if (self.poses.blink) [0.6, 0.87].forEach(function (at) {
        later(at, function () { show(self.poses.blink, true); });
        later(at + 0.11, function () { show(self.poses.blink, false); });
      });
    });
    later(shut + 0.17, function () {
      show(body, true);
      show(open, false);
      show(self.poses.inside, false);
      self.lift(0);
      self.isBusy = false;
    });
  };
  Thing.prototype.play = function (step) {
    var self = this, beat = this.plan.times[step];
    if (!beat) {
      this.pose(undefined);
      this.isBusy = false;
      return;
    }
    this.pose(beat[0]);
    later(beat[1], function () { self.play(step + 1); });
  };
  // A light from the end of it nearest the finger to the other.
  Thing.prototype.flow = function (x, y) {
    var path = this.plan.path, tone = this.plan.tone, end = path[path.length - 1];
    if (path.length < 2) return;
    if (Math.hypot(x - path[0][0], y - path[0][1]) > Math.hypot(x - end[0], y - end[1])) path = path.slice().reverse();
    var long = 0, marks = path.map(function (at, n) {
      if (n) long += Math.hypot(at[0] - path[n - 1][0], at[1] - path[n - 1][1]);
      return long;
    });
    for (var n = 0; n < 3; n++) {
      var spark = document.createElement('i');
      spark.className = 'spark';
      spark.style.cssText = 'left:0;top:0;width:' + units(26 - 5 * n) + ';height:' + units(26 - 5 * n) + ';margin:' +
        units(-13 + 2.5 * n) + ';background:radial-gradient(closest-side,rgb(' + tone.join() + '),transparent)';
      this.box.append(spark);
      spark.animate(path.map(function (at, step) {
        return { transform: 'translate(' + units(at[0]) + ',' + units(at[1]) + ')', offset: marks[step] / long };
      }), { duration: long / 330 * 1000 + 120, delay: 45 * n, fill: 'both' }).onfinish = (function (gone) {
        return function () { gone.remove(); };
      })(spark);
    }
  };
  // Steam, or sparks, out of the mouth of it.
  Thing.prototype.puff = function () {
    var plan = this.plan, isSpark = plan.kind === 'spark';
    var way = [plan.toward[0] - plan.at[0], plan.toward[1] - plan.at[1]], far = Math.hypot(way[0], way[1]) || 1;
    for (var n = 0; n < 6; n++) {
      var one = light(isSpark ? 'room-spark' : 'room-puff', plan.at[0], plan.at[1], isSpark ? 13 : 23, isSpark ? 13 : 21);
      if (!isSpark) one.className = 'puff';
      this.box.append(one);
      var reach = 24 + Math.random() * 26, aside = (Math.random() - 0.5) * 26;
      one.animate([{ transform: 'scale(.3)', opacity: 1 }, {
        transform: 'translate(' + units(way[0] / far * reach + aside) + ',' + units(way[1] / far * reach) + ') scale(1.3)', opacity: 0,
      }], { duration: 600 + Math.random() * 500, delay: 60 * n, fill: 'both', easing: 'ease-out' }).onfinish = (function (gone) {
        return function () { gone.remove(); };
      })(one);
    }
  };

  // ---------------------------------------------------------------------- a room

  function Room(frame, plan) {
    var self = this;
    this.name = frame.dataset.room;
    this.plan = plan;
    this.box = document.createElement('div');
    this.box.className = 'room-art';
    this.box.style.setProperty('--u', 'calc(100cqh/' + plan.size[1] + ')');
    frame.append(this.box);
    // The sea is behind the glass, and the wall is over it.
    this.panes = plan.glass.map(function (glass) {
      var pane = document.createElement('div');
      pane.className = 'glass';
      pane.style.cssText = 'left:' + units(glass[0]) + ';top:' + units(glass[1]) + ';width:' + units(glass[2] - glass[0]) +
        ';height:' + units(glass[3] - glass[1]);
      self.box.append(pane);
      return pane;
    });
    this.box.append(lay(this, { art: plan.art, at: [0, 0], size: plan.size }, [0, 0]));
    this.things = plan.things.map(function (thing, at) { return new Thing(thing, self, at); });
    // The aquarium itself, with somebody in it.
    if (plan.tank && window.tallTank) {
      var tank = document.createElement('div'), spot = plan.tank;
      tank.className = 'tank tall';
      tank.style.cssText = 'left:' + units(spot[0]) + ';top:' + units(spot[1]) + ';width:' + units(spot[2] - spot[0]) +
        ';height:' + units(spot[3] - spot[1]);
      tank.append(document.createElement('canvas'));
      this.box.append(tank);
      window.tallTank(tank.firstChild, this.name);
    }
    // The menu in front of it, where there is one.
    if (plan.menu) {
      var menu = new Image();
      menu.src = window.fresh('rooms/' + this.name + '-menu.webp');
      menu.alt = '';
      menu.className = 'menu';
      frame.append(menu);
    }
    frame.addEventListener('click', function (event) {
      var spot = self.spot(event), thing = self.under(spot);
      if (self.isCovered(spot)) return;
      if (thing) thing.answer(spot[0], spot[1]);
      else self.look(spot);
      self.wake();
    });
    frame.addEventListener('pointermove', function (event) {
      var spot = self.spot(event);
      frame.style.cursor = self.isCovered(spot) ? '' : self.under(spot) || self.pane(spot) >= 0 ? 'pointer' : '';
    });
    new IntersectionObserver(function (seen) {
      self.isSeen = seen[seen.length - 1].isIntersecting;
      self.wake();
    }).observe(frame);
  }
  Room.prototype.spot = function (event) {
    var box = this.box.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width * this.plan.size[0], (event.clientY - box.top) / box.height * this.plan.size[1]];
  };
  Room.prototype.isCovered = function (spot) {
    return (this.plan.menu || []).some(function (part) {
      return spot[0] > part[0] && spot[0] < part[2] && spot[1] > part[1] && spot[1] < part[3];
    });
  };
  Room.prototype.under = function (spot) {
    var best = null, near = Infinity;
    this.things.forEach(function (thing) {
      var off = thing.missed(spot[0], spot[1]);
      if (off <= near && off < Infinity) { near = off; best = thing; }
    });
    return best;
  };
  Room.prototype.pane = function (spot) {
    return this.plan.glass.findIndex(function (glass) {
      return spot[0] > glass[0] && spot[0] < glass[2] && spot[1] > glass[1] && spot[1] < glass[3];
    });
  };
  // Somebody swims by the window to see who knocked.
  Room.prototype.look = function (spot) {
    var at = this.pane(spot), pane = this.panes[at], glass = this.plan.glass[at];
    if (!pane || pane.firstChild || !window.SEA) return;
    var kind = GUESTS[Math.floor(Math.random() * GUESTS.length)], plan = window.SEA.swimmers[kind];
    // Small enough to be seen whole in a small porthole.
    var size = Math.min(1.5, 0.77 * (glass[3] - glass[1]) / Math.max(plan.size[0], plan.size[1]));
    var guest = document.createElement('i');
    guest.style.cssText = 'width:' + units(plan.size[0] * size) + ';height:' + units(plan.size[1] * size) +
      ';top:calc(50% - ' + units(plan.size[1] * size / 2) + ')' +
      ';background:url(' + window.fresh('sea/' + plan.art + '.webp') + ') 0 0/' + plan.count * 100 + '% 100%';
    pane.append(guest);
    var beats = plan.count === 5 ? window.SWING : Array.from({ length: plan.count }, function (one, n) { return n; });
    // Each picture whole, and held until the next.
    guest.animate(beats.concat(beats[0]).map(function (beat) {
      return { backgroundPosition: beat / (plan.count - 1) * 100 + '% 0', easing: 'steps(1)' };
    }), { duration: beats.length * 110, iterations: Infinity });
    var wide = pane.clientWidth, middle = (wide - guest.offsetWidth) / 2;
    guest.animate([{ transform: 'translateX(-110%)' }, { transform: 'translateX(' + (middle - wide * 0.05) + 'px)', offset: 0.32, easing: 'ease-in-out' },
      { transform: 'translateX(' + (middle + wide * 0.05) + 'px)', offset: 0.66, easing: 'ease-in' }, { transform: 'translateX(' + (wide + 10) + 'px)' }],
    { duration: 5200, fill: 'both', easing: 'ease-out' }).onfinish = function () { guest.remove(); };
  };
  Room.prototype.wake = function () {
    var self = this;
    if (this.isAwake) return;
    this.isAwake = true;
    requestAnimationFrame(function step(now) {
      self.isAwake = false;
      if (!self.isSeen) return;
      var isAlive = false;
      self.things.forEach(function (thing) {
        if (!thing.isAlive()) return;
        thing.go(now / 1000);
        isAlive = isAlive || !calm || thing.pushes.length > 0;
      });
      if (isAlive) { self.isAwake = true; requestAnimationFrame(step); }
    });
  };

  // Each is fetched when it is about to be seen, and not where it is not shown.
  // The row of them hides the next one from the watch until it is swiped in, so
  // that one is fetched along with the one before it.
  function open(frame) {
    if (!frame || frame.isOpen || !frame.offsetWidth) return;
    frame.isOpen = true;
    fetch(window.fresh('rooms/' + frame.dataset.room + '.json')).then(function (answer) { return answer.json(); })
      .then(function (plan) { new Room(frame, plan); }).catch(function () { /* The wall behind it stays. */ });
  }
  var watch = new IntersectionObserver(function (seen) {
    seen.forEach(function (one) {
      if (!one.isIntersecting) return;
      watch.unobserve(one.target);
      open(one.target);
      var figure = one.target.closest('figure'), next = figure && figure.nextElementSibling;
      open(next && next.querySelector('.pane'));
    });
  }, { rootMargin: '500px' });
  document.querySelectorAll('[data-room]').forEach(function (frame) { watch.observe(frame); });

  // --------------------------------------------------------- the sides of the boat

  // What is on either side of the page on a wide screen, from the top of the
  // boat down, and which of them go first when there is not space for all.
  var DECKS = ['hangar', 'workshop', 'aquarium', 'dive-log', 'shop', 'control', 'settings'],
    FIRST = ['hangar', 'aquarium', 'dive-log', 'shop', 'workshop', 'control', 'settings'];
  // A room is so many units across and down, and a space between two of them is
  // at least and at most so many. A room may be narrower or wider than the side
  // by what the post at the edge of the screen hides.
  var WIDE = 492, TALL = 1040, LEAST = 140, MOST = 230, SLACK = 0.04, SPACES = 8, EDGE = 44;
  var roomy = window.matchMedia('(min-width: 1680px)');
  var boat = document.querySelector('.boat'), sides = document.querySelectorAll('.side');
  // Each room is made once and kept, since somebody swims in some of them.
  var cabins = {};
  function put(where, kind, room) {
    var frame = document.createElement('div');
    frame.className = kind;
    where.append(frame);
    if (room) {
      frame.dataset.room = room;
      watch.observe(frame);
    }
    return frame;
  }
  function fit() {
    var wide = sides[0].offsetWidth;
    if (!wide) return;
    // They go down past the menus as well where those leave them space.
    var last = document.getElementById('rooms');
    var tall = (roomy.matches ? boat.offsetHeight - EDGE : last.offsetTop) - EDGE;
    var units = tall / wide * WIDE / (1 - SLACK), least = tall / wide * WIDE / (1 + SLACK);
    var many = Math.max(2, Math.min(DECKS.length, Math.floor((units + LEAST) / (TALL + LEAST))));
    // One space between two rooms, or as many as it takes to fill the side.
    var spaces = Math.max(1, Math.ceil((least - many * TALL) / (many - 1) / MOST));
    var between = Math.max(0, Math.min(MOST, (units - many * TALL) / (many - 1) / spaces));
    var unit = tall / (many * TALL + (many - 1) * spaces * between);
    var shown = DECKS.filter(function (name) { return FIRST.indexOf(name) < many; }), plan = spaces + ',' + shown;
    sides.forEach(function (side) {
      var way = side.classList.contains('left') ? '-left' : '-right';
      side.style.setProperty('--unit', unit + 'px');
      side.style.setProperty('--between', between);
      side.style.height = tall + 'px';
      if (side.dataset.shown === plan) return;
      side.dataset.shown = plan;
      side.textContent = '';
      // The two sides start four apart, so that the same space is never on both
      // at once.
      var next = way === '-left' ? 0 : SPACES / 2;
      shown.forEach(function (name, n) {
        for (var i = 0; n && i < spaces; i++) put(put(side, 'between'), 'space', 'deck-' + (next++ % SPACES + 1));
        if (cabins[name + way]) side.append(cabins[name + way]);
        else cabins[name + way] = put(side, 'cabin', name + way);
      });
    });
  }
  // What is in them is measured as well, so they wait for the next frame.
  if (boat) new ResizeObserver(function () { requestAnimationFrame(fit); }).observe(boat);
})();
