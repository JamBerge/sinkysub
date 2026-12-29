// The ATLAS coin. The world goes round in it as it does in the game, and every
// so often the whole coin spins as well, or at once when it is tapped.
// tools/sitecoin.py draws the coin at each step of the world's turn, and a slice
// of its edge.
(function () {
  'use strict';
  if (!window.standCanvas) return;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The world's steps and how many stand in a row, and the seconds to a step.
  var STEPS = 78, ACROSS = 13, HOLD = 0.06;
  // In points of the game: the picture's side, the coin's reach, how thick it is
  // and the line round it.
  var SIDE = 35, REACH = 15.9, THICK = 3.6, LINE = 0.8;
  // In seconds: a spin on its own at the end of each time round the world, and
  // the one a tap gives it, so many times over and with a hop.
  var ROUND = STEPS * HOLD, SPIN = 1.5, FLICK = 1.3, TIMES = 4;

  function isHere(picture) { return picture && picture.complete && picture.naturalWidth > 0; }
  function share(from, long) { return Math.max(0, Math.min(1, from / long)); }

  // Paints it about (0, 0), so many pixels to a point.
  function paint(pen, coin, edge, step, turn, scale) {
    var face = Math.abs(Math.cos(turn)), side = Math.sin(turn) * Math.sign(Math.cos(turn));
    var near = side * THICK / 2, cut = coin.naturalWidth / ACROSS;
    pen.save();
    pen.imageSmoothingQuality = 'high';
    pen.scale(scale, scale);
    // Seen from the front there is only its face. Otherwise its edge is beside
    // it, out as far as the face on the back.
    if (Math.abs(side) > 0.01) {
      pen.save();
      pen.beginPath();
      [near, -near].forEach(function (x) {
        pen.moveTo(x + REACH * face, 0);
        pen.ellipse(x, 0, REACH * face, REACH, 0, 0, 2 * Math.PI);
      });
      pen.rect(-Math.abs(near), -REACH, 2 * Math.abs(near), 2 * REACH);
      pen.lineWidth = 2 * LINE;
      pen.strokeStyle = 'rgb(9,11,18)';
      pen.stroke();
      pen.clip();
      pen.drawImage(edge, -SIDE / 2, -SIDE / 2, SIDE, SIDE);
      pen.restore();
    }
    pen.translate(near, 0);
    pen.scale(face, 1);
    pen.drawImage(coin, step % ACROSS * cut, Math.floor(step / ACROSS) * cut, cut, cut, -SIDE / 2, -SIDE / 2, SIDE, SIDE);
    // It catches the light as it turns to it, and is in the shade turned away.
    pen.globalAlpha = 0.45 * Math.abs(side);
    pen.fillStyle = side < 0 ? 'rgb(255,250,224)' : 'rgb(12,32,78)';
    pen.beginPath();
    pen.arc(0, 0, REACH, 0, 7);
    pen.fill();
    pen.restore();
  }

  // Stands the coin at the foot of a canvas, as wide as `size` pixels, with
  // whatever is over it for it to hop into.
  window.spinCoin = function (canvas, size) {
    var time = 0, flicked = Infinity, coin = null, edge = null;
    new IntersectionObserver(function (seen, watch) {
      if (!seen[seen.length - 1].isIntersecting) return;
      coin = window.fetchArt('coin-turn');
      edge = window.fetchArt('coin-edge');
      watch.disconnect();
    }, { rootMargin: '600px' }).observe(canvas);
    window.standCanvas(canvas, function (pen, passed, wide, tall) {
      time += passed;
      flicked += passed;
      if (!isHere(coin) || !isHere(edge)) return;
      var own = calm ? 0 : share(time % ROUND - ROUND + SPIN, SPIN), given = share(flicked, FLICK);
      var turn = 2 * Math.PI * (own * own * (3 - 2 * own) + TIMES * (1 - Math.pow(1 - given, 3)));
      pen.save();
      pen.translate(wide / 2, tall - size / 2 - 4 * given * (1 - given) * (tall - size));
      paint(pen, coin, edge, Math.floor(time / HOLD) % STEPS, turn, size / SIDE);
      pen.restore();
    });
    canvas.addEventListener('click', function () { if (flicked > FLICK) flicked = 0; });
  };

  window.spinCoin(document.getElementById('atlas-coin'), 112);
})();
