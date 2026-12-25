/* People: the human figures of the simulations, seen from the side and animatable.
   Each person is made of parts: a HEAD taken from Pablo Stanley's Humaaans collection
   (https://www.humaaans.com, CC0 1.0 public-domain dedication; credited anyway, see the credits at the bottom of the pages), an armless TORSO
   chosen among five garments, arms and legs drawn in code (each a single outline that bends
   smoothly at elbow and knee), mitten hands and two kinds of shoes. No outlines: filled shapes, flat style.

   People.draw(c, x, y, h, o): feet at (x, y), height h (px); o = options, all optional:
   - head: one of People.HEADS ('short-1', 'short-2', 'short-beard', 'top', 'no-hair', 'chongo',
            'curly', 'wavy', 'airy', 'long', 'pony');
   - torso: 'tshirt' | 'hoodie' | 'jacket' | 'labcoat' | 'turtleneck';
   - shoe: 'pointed' (from the collection) | 'tennis';
   - skin: colour '#rrggbb'; shirt, trousers, shoes, hair: a drawing colour "role"
     ('fabric', 'fabric2', 'paint', 'wood', 'metal', 'wall', 'rubber', 'hair': see js/drawings.js) or a '#rrggbb' colour;
   - pose: 'standing' (standing still), 'walking' (walking), 'pushing' (pushing: torso leaning, arms against an object),
           'armsUp' (arms raised), 'reaching' (arms stretched forward, upright), 'throwing' (elbow forward and hand up, to throw);
           or an object with the positions of the joints, for movements the named poses do not cover (see People.joints);
   - lift: only for 'throwing', raises (+) or lowers (−) the front hand by this many px along a vertical line, bending the arm to follow;
   - ph: step phase (radians) for 'walking' and 'pushing'; dir: +1 faces right, −1 faces left;
   - skates: true adds skate blades under the shoes.
   People.faded(c, x, y, h, o, a): the same person, transparent with opacity a (for the silhouettes left behind).
   People.hand(h, o): position of the frontmost hand relative to the feet, to rest it on an object.
   People.joints(o): the joints of a named pose as an object that can be modified and passed back as "pose":
     {lean, hip, feet: [{x, y, tilt}, ...], hands: [{x, y}, ...], palm}. Lengths are fractions of the height h, x forwards
     from the hip, y upwards from the ground (hip is a height too); feet = ankles, hands = wrists; [0] = limb nearer the viewer;
     tilt = rotation of the shoe (rad, 0 = flat, negative = heel raised); palm = 1 hand open against an object, 0 relaxed.
     Knees and elbows are found from these positions.
   People.mixJoints(A, B, t): joints between A (t = 0) and B (t = 1), to move smoothly from one pose to another.
   People.pushOff(hA, hB, opening): the poses of two skaters who push each other away (see the function).
   People.drawHand(c, x, y, ang, h, skin): a hand on its own (wrist at (x, y), fingers towards ang), sized as for a person h tall.

   Units: u = h/430 pixels per unit; 430 units is the height of a full figure in the collection, so the
   measures written below (limb widths, torso and shoe shapes) are in those units. */
window.People = (() => {
  /* ---- The 11 heads: SVG paths from the collection (original position and colour only, metadata removed).
     Each head is a list of parts [role, path]: 'P' = skin, 'C' = hair, in drawing order.
     All have the base of the neck at the point (66, 104) of the original 136 × 104 box. */
  const DATA = {
    'short-1': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M81.55,41.70 C78.30,43.52 75.98,46.93 73.19,51.41 C72.51,51.14 71.77,51 71,51 C67.68,51 65,53.68 65,57 C65,58.68 65.69,60.20 66.80,61.29 C65.41,63.25 63.86,65.29 62.08,67.41 C55.42,63.41 50.47,51.78 56.83,40.55 C62.29,18.05 93.26,32.02 99.22,28.22 C100.52,36.39 96.32,42.97 81.55,41.70 Z']
    ],
    'short-2': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M60.41,70.30 C57.40,56.90 48.82,47.77 50.13,41.78 C51.00,37.78 53.33,35.30 57.12,34.33 C59.07,26.41 65.38,23.04 76.05,24.23 C92.05,26.00 101.81,32.64 97.60,47.26 C93.72,47.26 89.04,45.86 82.57,48.26 C80.52,49.02 79.05,51.39 78.16,55.35 L75.24,55.35 C72.40,50.65 69.60,48.92 66.85,50.17 C64.09,51.41 63.46,54.44 64.96,59.25 L63.52,70.30 L60.41,70.30 Z']
    ],
    'short-beard': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M75.13,48.38 C76.05,61.18 78.48,67.58 82.42,67.58 C88.33,67.58 93.35,63.83 95.94,63.83 C97.84,63.83 97.41,66.19 96.16,67.95 C95.13,69.40 90.09,70.79 90.09,73.04 C90.09,75.28 94.07,73.54 94.07,74.87 C94.07,77.08 94.77,81.22 90.95,81.22 C87.08,81.22 75.99,79.81 74.09,74.07 C72.86,70.36 72.07,62.69 71.71,51.04 C71.48,51.01 71.24,51 71,51 C67.68,51 65,53.68 65,57 C65,58.68 65.69,60.20 66.80,61.29 C65.41,63.25 63.86,65.29 62.08,67.41 C55.38,63.39 50.41,51.62 56.96,40.32 C58.77,34.79 62.86,31.83 67.70,30.46 C71.62,28.82 75.69,28.63 79.13,29.62 C85.86,30.19 91.87,32.25 93.58,33.47 C93.58,39.84 92.34,41.73 81.79,41.57 C79.20,42.94 77.21,45.29 75.13,48.38 Z']
    ],
    'top': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M66.99,30.78 C79.05,26.60 94.70,31.49 92.60,41.28 C91.26,47.56 83.98,50.70 76.81,54.06 C75.76,52.23 73.75,51 71.44,51 C68.04,51 65.29,53.68 65.29,57 C65.29,58.19 65.64,59.30 66.26,60.24 C63.85,62.33 62.15,64.85 61.74,68.13 C57.85,68.13 51.58,56.72 53.65,45.90 C53.11,45.96 52.55,46 52,46 C43.71,46 37,39.28 37,31 C37,22.71 43.71,16 52,16 C60.21,16 66.88,22.60 66.99,30.78 Z']
    ],
    'no-hair': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z']
    ],
    'chongo': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M82.66,28.36 C79.38,27.36 74.62,27.03 72.62,27.26 C73.76,24.53 74.21,21.48 73.84,18.52 C73.48,15.65 72.19,13.20 71.01,10.63 C70.46,9.45 69.84,8.27 68.91,7.37 C67.97,6.44 66.77,5.83 65.52,5.54 C64.24,5.25 62.90,5.27 61.62,5.54 C61.05,5.66 60.54,5.92 59.98,6.06 C59.41,6.21 59.14,5.86 58.72,5.50 C57.72,4.63 56.26,4.21 55.00,4.05 C53.59,3.88 52.12,4.10 50.77,4.56 C49.45,5.01 48.19,5.75 47.24,6.82 C46.82,7.30 46.43,7.84 46.18,8.44 C46.08,8.69 46.06,8.83 45.82,8.92 C45.59,9.01 45.33,9.01 45.09,9.09 C42.83,9.86 40.89,11.61 39.83,13.85 C39.22,15.17 38.93,17.47 39.01,20.06 C39.09,22.65 41.42,29.40 43.61,31.87 C45.56,34.06 48.43,35.52 51.19,36.15 C49.36,38.25 48.13,40.87 47.23,43.54 C46.25,46.44 45.64,49.45 45.42,52.52 C45.20,55.44 45.18,58.52 45.87,61.37 C46.51,64.04 47.87,66.23 50.16,67.62 C51.20,68.25 52.33,68.73 53.46,69.17 C54.57,69.60 55.69,70.02 56.86,70.26 C59.07,70.72 61.62,70.64 63.32,68.88 C63.93,68.24 64.61,67.45 65.06,66.67 C65.22,66.39 65.31,66.21 65.12,65.94 C64.88,65.61 64.51,65.36 64.20,65.11 C62.49,63.65 61.43,61.71 61.16,59.40 C60.89,57.06 61.52,54.03 63.79,53.01 C66.60,51.75 69.70,53.20 72.20,54.55 C73.26,50.80 75.44,47.43 78.86,45.71 C82.64,43.81 86.98,43.58 90.87,41.95 C91.88,41.53 92.91,41.04 93.66,40.18 C93.97,39.81 94.33,39.34 94.46,38.87 C94.62,38.24 94.22,37.71 93.90,37.22 C92.24,34.62 85.94,29.36 82.66,28.36 Z']
    ],
    'curly': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M102.77,25.16 C102.27,23.41 100.94,21.91 99.14,21.47 C98.70,21.36 98.25,21.32 97.80,21.34 C97.64,21.34 97.59,21.39 97.52,21.28 C97.46,21.19 97.46,20.99 97.44,20.89 C97.36,20.58 97.27,20.28 97.16,19.99 C96.79,18.99 96.15,18.10 95.39,17.35 C93.96,15.95 92.03,14.99 90.03,14.81 C88.93,14.72 87.84,14.90 86.80,15.25 C86.27,15.44 85.74,15.67 85.24,15.92 C85.08,16.00 84.59,16.38 84.44,16.35 C84.27,16.32 83.93,15.90 83.79,15.80 C82.09,14.49 79.99,13.98 77.87,14.00 C75.47,14.01 73.17,14.13 71.18,15.59 C70.75,15.90 70.35,16.24 69.97,16.59 C69.77,16.78 69.57,16.98 69.39,17.18 C69.27,17.30 69.16,17.42 69.06,17.55 C68.88,17.77 68.91,17.84 68.66,17.69 C67.70,17.11 66.59,16.83 65.47,16.97 C64.80,17.05 64.15,17.25 63.54,17.52 C63.33,17.61 62.84,17.96 62.62,17.97 C62.40,17.97 61.92,17.64 61.69,17.55 C60.46,17.10 59.14,16.99 57.84,17.20 C56.51,17.41 55.19,17.95 54.06,18.68 C53.52,19.04 53.05,19.43 52.66,19.96 C52.50,20.18 52.35,20.42 52.16,20.63 C52.05,20.76 51.84,20.88 51.78,21.04 C51.82,20.95 50.32,20.37 50.18,20.33 C49.43,20.14 48.66,20.18 47.93,20.42 C46.54,20.88 45.35,21.90 44.37,22.94 C43.87,23.48 43.43,24.08 43.06,24.71 C42.88,25.01 42.72,25.33 42.57,25.64 C42.49,25.80 42.45,25.99 42.35,26.13 C42.23,26.31 42.14,26.31 41.92,26.39 C40.79,26.79 39.76,27.46 38.97,28.37 C38.18,29.29 37.66,30.42 37.44,31.61 C37.43,31.68 37.42,31.97 37.38,32.01 C37.32,32.06 37.10,32.03 37.01,32.04 C36.71,32.08 36.42,32.13 36.12,32.20 C35.59,32.33 35.06,32.52 34.56,32.76 C32.63,33.72 31.25,35.51 30.57,37.53 C29.86,39.65 29.87,42.08 30.72,44.16 C30.86,44.49 31.02,44.82 31.21,45.13 C31.33,45.31 31.37,45.32 31.29,45.51 C31.21,45.73 31.05,45.95 30.95,46.17 C30.62,46.87 30.39,47.62 30.24,48.38 C30.01,49.63 29.89,50.95 30.12,52.21 C30.23,52.79 30.42,53.37 30.71,53.89 C30.86,54.15 31.04,54.41 31.23,54.64 C31.33,54.76 31.44,54.88 31.56,54.99 C31.62,55.05 31.70,55.11 31.76,55.18 C31.89,55.35 31.92,55.21 31.85,55.46 C31.76,55.82 31.54,56.16 31.40,56.51 C31.26,56.86 31.14,57.22 31.02,57.59 C30.79,58.32 30.60,59.07 30.47,59.83 C30.24,61.30 30.28,62.86 30.97,64.20 C31.27,64.77 31.69,65.28 32.21,65.67 C32.46,65.86 32.73,66.03 33.02,66.16 C33.17,66.23 33.35,66.26 33.42,66.41 C33.49,66.56 33.39,66.86 33.36,67.03 C33.15,68.52 33.04,70.08 33.48,71.54 C33.89,72.89 34.79,74.07 35.95,74.86 C38.21,76.38 41.26,76.29 43.63,75.07 C44.25,74.76 44.83,74.36 45.35,73.90 C46.66,75.67 49.37,75.61 51.29,75.11 C53.69,74.48 55.61,72.81 56.72,70.63 C58.23,72.47 61.41,71.87 62.46,69.87 C62.71,69.38 62.87,68.84 62.94,68.30 C62.98,68.01 62.96,67.72 62.99,67.44 C63.02,67.07 63.27,66.72 63.40,66.37 C63.68,65.69 63.84,64.98 63.85,64.24 C63.86,63.86 63.81,63.48 63.77,63.10 C63.74,62.76 63.83,62.44 63.89,62.10 C63.27,62.20 62.52,62.04 61.95,61.86 C61.38,61.68 60.85,61.22 60.44,60.80 C59.51,59.83 58.95,58.55 58.56,57.27 C57.70,54.48 58.05,51.12 60.86,49.59 C62.17,48.88 66.10,48.88 67.66,49.23 C69.30,49.60 71.16,53.22 71.25,53.56 C71.31,53.77 71.28,54.03 71.47,54.17 C71.90,54.48 72.60,53.95 72.91,53.68 C73.45,53.23 73.84,52.62 74.17,52.00 C74.90,50.66 75.49,49.23 75.90,47.76 C76.22,46.63 76.43,45.46 76.84,44.36 C77.26,43.27 77.92,42.29 78.93,41.67 C80.04,40.99 81.31,40.63 82.53,40.21 C83.74,39.79 84.92,39.27 85.86,38.38 C86.06,38.18 86.26,37.98 86.43,37.74 C86.56,37.56 86.69,37.21 86.89,37.10 C87.20,36.92 87.65,37.39 87.92,37.56 C89.24,38.39 90.34,39.56 91.23,40.84 C92.11,42.11 92.84,43.33 93.43,44.75 C93.86,45.81 94.14,47.15 94.90,48.02 C95.25,48.40 97.80,48.63 98.62,48.30 C99.45,47.96 100.38,47.09 100.65,46.54 C100.94,45.98 101.00,45.37 100.88,44.75 C100.81,44.39 100.67,44.06 100.59,43.70 C100.52,43.40 100.46,43.12 100.31,42.85 C100.04,42.33 99.57,41.96 99.01,41.81 C99.59,41.26 100.08,40.62 100.42,39.89 C100.77,39.14 101.07,38.22 101.15,37.39 C101.22,36.72 101.11,36.02 100.75,35.45 C100.36,34.84 99.68,34.44 99.08,34.07 C99.99,33.36 100.76,32.50 101.40,31.55 C102.63,29.70 103.40,27.36 102.77,25.16 Z']
    ],
    'wavy': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M94.40,44.98 C94.17,43.58 93.59,42.02 93.12,40.70 C92.51,38.99 91.60,37.45 90.59,36.00 C88.70,33.27 86.42,30.80 83.91,28.76 C79.33,25.02 73.49,22.86 67.75,23.56 C64.85,23.91 62.04,25.02 59.65,26.86 C57.48,28.52 55.40,30.97 52.60,31.14 C49.55,31.33 46.76,28.64 44.32,26.98 C41.56,25.11 38.63,23.74 35.41,23.21 C30.01,22.33 24.94,24.15 21.22,28.58 C17.27,33.29 14.39,40.20 16.99,46.44 C17.47,47.60 18.09,48.58 18.99,49.39 C19.80,50.13 21.05,50.92 21.38,52.11 C21.74,53.37 20.68,55.00 20.28,56.14 C19.69,57.77 19.21,59.49 19.38,61.26 C19.66,64.17 21.49,66.96 23.43,68.87 C25.40,70.82 27.82,71.94 30.40,72.45 C32.13,72.80 33.90,72.99 35.65,72.86 C36.52,72.79 37.29,72.55 38.14,72.36 C38.96,72.17 39.42,72.39 40.11,72.84 C43.35,74.93 46.83,75.74 50.57,75.43 C53.72,75.17 57.35,74.40 59.93,72.24 C62.78,69.84 62.73,66.53 62.05,63.00 C62.77,63.35 64.74,63.57 63.56,62.16 C63.09,61.61 62.21,61.38 61.61,61.05 C60.92,60.67 60.21,60.18 59.67,59.55 C57.48,57.04 59.69,51.93 62.44,51.08 C66.52,49.83 67.43,55.60 70.34,57.09 C72.02,57.95 73.77,56.78 75.02,55.58 C76.70,53.98 77.85,51.85 78.84,49.69 C79.65,47.91 80.41,46.10 81.24,44.33 C81.63,43.50 82.97,41.16 82.30,40.22 C85.22,39.64 88.48,40.85 90.99,42.45 C92.03,43.11 92.83,43.83 93.38,44.99 C93.50,45.24 93.76,45.98 94.08,46.01 C94.69,46.07 94.46,45.33 94.40,44.98']
    ],
    'airy': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M78.46,27.68 C75.30,27.16 66.78,26.80 65.21,26.81 C64.20,26.81 63.12,27.03 62.52,26.11 C62.04,25.36 62.21,24.08 62.07,23.21 C61.90,22.19 61.66,21.18 61.42,20.18 C60.73,17.33 59.69,14.62 58.23,12.07 C55.49,7.30 51.48,3.56 46.41,1.38 C40.82,-1.02 34.49,-1.57 28.48,-1.08 C22.04,-0.56 16.21,1.56 10.13,3.56 C4.34,5.46 -1.72,6.21 -7.77,5.28 C-13.88,4.35 -18.49,1.04 -23.64,-2.09 C-28.91,-5.31 -34.93,-7.41 -41.16,-6.93 C-46.98,-6.47 -52.34,-4.07 -57.14,-0.87 C-61.64,2.13 -65.36,5.74 -67.45,10.82 C-69.71,16.29 -69.71,22.29 -66.00,27.12 C-60.62,34.12 -50.65,35.93 -42.34,35.75 C-37.54,35.65 -32.83,34.77 -28.29,33.18 C-22.25,31.05 -17.02,27.45 -11.37,24.52 C-8.71,23.15 -5.97,22.02 -3.09,21.21 C-0.30,20.42 2.43,20.06 4.96,21.75 C7.63,23.53 10.03,25.28 13.09,26.40 C16.02,27.47 19.13,28.07 22.25,28.05 C28.33,28.00 34.33,26.10 40.23,24.84 C45.05,23.80 50.20,22.77 55.11,23.76 C57.16,24.18 60.15,25.04 60.89,27.17 C48.44,29.42 43.55,44.83 47.06,56.13 C48.95,62.24 60.34,69.37 64.77,66.16 C67.58,64.13 65.88,61.46 64.77,59.70 C62.66,56.32 61.94,51.99 65.85,49.64 C69.22,47.62 72.76,52.43 72.83,52.42 C73.75,52.35 81.76,47.82 87.27,41.22 C92.71,41.54 93.53,37.96 92.23,35.02 C90.94,32.09 82.83,28.40 78.46,27.68 Z']
    ],
    'long': [
      ['C', 'M95.76,45.29 C99.20,57.99 103.70,86.54 99.11,91.02 L70.11,91.02 C70.11,90.97 70.11,90.91 70.10,90.86 C59.35,89.67 51,80.56 51,69.5 L51,48.5 C51,36.62 60.62,27 72.5,27 L74.5,27 C85.28,27 94.21,34.93 95.76,45.29 Z'],
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M68.74,61.87 C69.85,73.75 69.41,87.31 66.11,90.53 L37.11,90.53 C35.50,62.46 51.11,73.33 51.11,46.90 C52.09,45.95 53.01,45.01 53.92,44.19 L53.88,43.42 C58.91,33.14 65.28,28 73.00,28 C84.58,28 88.23,33.38 91.34,37.96 C89.02,45.94 79.99,47.13 71.96,52.10 C71.01,51.34 69.81,50.88 68.5,50.88 C65.46,50.88 63,53.34 63,56.38 C63,59.41 65.46,61.88 68.5,61.88 C68.58,61.88 68.66,61.87 68.74,61.87 Z']
    ],
    'pony': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M70.56,63.98 C67.59,69.69 63.47,74 59.36,74 C51.55,74 46,63.55 46,52.32 C46,51.93 46.00,51.54 46.02,51.15 C37.76,56.82 31.39,68 20.46,68 C5.58,68 -0.31,38 20.46,38 C34.59,38 41.54,40.06 47.53,43.10 C48.71,39.77 50.51,36.97 52.72,35.01 C53.25,34.42 54.06,33.85 55.11,33.32 C55.75,32.97 56.41,32.68 57.09,32.47 C60.71,31.14 65.94,30.20 71.79,30.00 C72.88,29.96 73.95,29.95 75.00,29.96 C75.01,24.46 79.48,20 85,20 C90.52,20 95,24.47 95,30 C95,35.34 90.81,39.70 85.54,39.98 C82.52,40.91 78.65,41.59 74.35,41.88 C74.77,43.45 75,45.23 75,47.25 C75,49.02 74.80,50.91 74.44,52.83 C73.51,51.72 72.26,51 71,51 C67.46,51 65,53.91 65,57 C65,60.92 67.26,63.75 70.56,63.98 Z']
    ]

  };
  const HEADS = Object.keys(DATA);
  // the paths become Path2D only once, on first request
  const PATHS = {};
  const paths = n => PATHS[n] || (PATHS[n] = DATA[n].map(([r, d]) => [r, new Path2D(d)]));

  // colour 'rgb(r, g, b)' or '#rrggbb' → '#rrggbb', darkened (f < 1) or lightened (f > 1)
  function hex(col, f = 1) {
    let m;
    if (col[0] === '#') m = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
    else m = String(col).match(/[\d.]+/g).slice(0, 3).map(Number);
    return '#' + m.map(v => { v = f <= 1 ? v * f : v + (255 - v) * (f - 1); return Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'); }).join('');
  }
  // a drawing colour role ('fabric', 'paint'...) or an already written colour
  const col = (K, v) => v[0] === '#' ? v : hex(K[v]);

  // head in the original file's coordinates (base of the neck at (66, 104)): fills the parts with skin and hair
  function head(c, n, skin, hair) {
    for (const [r, p] of paths(HEADS.includes(n) ? n : 'short-1')) { c.fillStyle = r === 'P' ? skin : hair; c.fill(p, 'evenodd'); }
  }

  /* ---- Joints ----
     In the person's coordinates: origin between the feet, x forwards, y downwards; h = height (px).
     Returns the hip (0, ay), for each leg the knee and ankle (knee, ankle) and the tilt of the shoe (tilt),
     for each arm the shoulder, elbow and wrist (sp, gom, man), the torso tilt and the foot radius rp.
     Index 0 = limb nearer the viewer, 1 = far limb. */
  function geometry(h, o) {
    if (typeof o.pose === 'object') return fromJoints(h, o.pose);
    const pose = o.pose || 'standing', p = o.ph || 0;
    const stepping = pose === 'walking' || pose === 'pushing';
    const lean = pose === 'pushing' ? PUSH.lean : 0;                    // torso leaning forward (rad)
    const rp = FOOT * h;
    /* Height of the hip: lowest with the feet far apart, just before the front one lands, so that the body is already rising
       when the leg takes the weight and the knee gives gently. In between it is as high as the leg on the ground allows,
       so that this leg is almost straight. */
    const dip = shift => Math.abs(Math.sin(p + shift)) ** 2.5;       // 1 when lowest, 0 when highest; shift = how early (rad)
    const hip = pose === 'walking' ? 0.52 - 0.034 * dip(0.06) : pose === 'pushing' ? 0.495 - 0.018 * dip(0.25) : 0.521;
    const G = [0, 1].map(i => legTo(h, hip, stepping ? step(p + i * Math.PI, pose === 'pushing')
      : { x: i ? -0.024 : 0.024, y: ANKLE, tilt: 0 }));               // standing: feet flat, slightly apart
    const ay = -(hip - ANKLE + FOOT) * h;
    // arms: angle from the downward vertical (positive = forwards) and elbow bend
    const arm = (i, q) => {
      if (pose === 'armsUp') return { a: i ? 2.5 : 2.75, e: 0.2 };
      if (pose === 'reaching') return { a: i ? 1.35 : 1.45, e: 0.05 };  // almost horizontal, towards whoever is in front
      if (pose === 'throwing') return i ? { a: 0.06, e: 0.12 } : { a: 1.45, e: 1.35 }; // elbow forward, forearm upward
      if (stepping) return { a: -0.45 * Math.sin(q), e: 0.35 };
      return { a: 0.06, e: 0.12 };
    };
    /* The arms are as long as in the collection's figures: with the arm straight, the hand reaches mid-thigh. */
    const ls = 0.177 * h, la = 0.165 * h;
    /* Arm that moves the hand vertically by d (px) from the pose (a, e): the shoulder, the elbow and the centre of the hand
       (15 units past the wrist, as in handPoint) form a triangle with two known sides, so its angles follow from
       the distance r between shoulder and hand (law of cosines). The elbow always bends the natural way (e ≥ 0). */
    const lifted = (a, e, d) => {
      const lf = la + 15 * h / 430;                                    // elbow to centre of the hand
      const hx = ls * Math.sin(a) + lf * Math.sin(a + e), hy = ls * Math.cos(a) + lf * Math.cos(a + e) - d;
      const r = Math.min(Math.hypot(hx, hy), ls + lf);                 // beyond full stretch the arm stays straight
      const bend = Math.acos(Math.max(-1, Math.min(1, (r * r - ls * ls - lf * lf) / (2 * ls * lf))));
      return { a: Math.atan2(hx, hy) - Math.atan2(lf * Math.sin(bend), ls + lf * Math.cos(bend)), e: bend };
    };
    const B = [0, 1].map(i => {
      if (pose === 'pushing') return armTo(h, hip, lean, PUSH.wrist);   // the hands stay still on the object while the hip bobs
      let { a, e } = arm(i, stepping ? p + i * Math.PI : 0);
      if (i === 0 && pose === 'throwing' && o.lift) ({ a, e } = lifted(a, e, o.lift));
      const sp = { x: 0, y: -0.295 * h };
      const elbow = { x: sp.x + ls * Math.sin(a), y: sp.y + ls * Math.cos(a) };
      const wrist = { x: elbow.x + la * Math.sin(a + e), y: elbow.y + la * Math.cos(a + e) };
      return { sp, elbow, wrist };
    });
    return { ay, G, B, lean, rp };
  }
  /* Pushing: tilt of the torso (rad) and position of the wrists (format of People.joints). The shoulders come down towards the
     hands, so the arms are stretched forwards and the hands press on the side of an object about 0.6 h tall, near its top. */
  const PUSH = { lean: 0.65, wrist: { x: 0.423, y: 0.505 } };
  const ANKLE = 18 / 430, FOOT = 0.024;  // height of the ankle above the sole, and foot radius rp (fractions of h)
  /* Angles of a limb made of two segments l1 and l2 whose end must reach (x, y) from its root (y downwards), by the law of cosines:
     a = angle of the first segment from the downward vertical, b = bend of the joint (≥ 0). Out of reach, the limb stays straight.
     s = +1: the joint bends the end forwards (elbow); s = −1: backwards (knee). */
  function twoSegments(x, y, l1, l2, s) {
    const r = Math.min(Math.hypot(x, y), l1 + l2);
    const b = Math.acos(Math.max(-1, Math.min(1, (r * r - l1 * l1 - l2 * l2) / (2 * l1 * l2))));
    return { a: Math.atan2(x, y) - s * Math.atan2(l2 * Math.sin(b), l1 + l2 * Math.cos(b)), b };
  }
  // leg of a person h tall with the hip at height hip and the foot f = {x, y, tilt} (in the format of People.joints)
  function legTo(h, hip, f) {
    const L1 = 0.245 * h, L2 = 0.235 * h;                             // thigh, shin
    const { a, b } = twoSegments(f.x * h, (hip - f.y) * h, L1, L2, -1);
    const knee = { x: L1 * Math.sin(a), y: L1 * Math.cos(a) };
    return { knee, ankle: { x: knee.x + L2 * Math.sin(a - b), y: knee.y + L2 * Math.cos(a - b) }, tilt: f.tilt };
  }
  // arm of a person h tall with the hip at height hip and the torso tilted by lean, with the wrist at m = {x, y} (same format)
  function armTo(h, hip, lean, m) {
    const ls = 0.177 * h, la = 0.165 * h, ci = Math.cos(lean), si = Math.sin(lean), sp = { x: 0, y: -0.295 * h };
    const x = m.x * h, y = (hip - m.y) * h;                           // wrist from the hip, then in the frame of the tilted torso
    const { a, b } = twoSegments(x * ci + y * si, -x * si + y * ci - sp.y, ls, la, 1);
    const elbow = { x: ls * Math.sin(a), y: sp.y + ls * Math.cos(a) };
    return { sp, elbow, wrist: { x: elbow.x + la * Math.sin(a + b), y: elbow.y + la * Math.cos(a + b) } };
  }
  /* The foot during a step, as {x, y, tilt} (format of People.joints); q = phase of this leg (rad).
     For half a turn (q from π/2 to 3π/2) the foot is on the ground: it lands on the heel, lies flat, then the heel rises and
     the foot rolls on its toe. In the other half it swings forward, toe down at first and toe up before landing.
     On the ground the foot goes back by STRIDE while q grows by π, so it does not slide if the phase
     grows by π / STRIDE (about 7.65 rad) for each height h covered: 4.5 rad per metre for a person 1.7 m tall.
     When pushing, the feet stay behind the hip, land almost flat and push more with the toe. */
  const STRIDE = 0.41, HEEL = -11 / 430, TOE = 45 / 430;               // HEEL, TOE = ends of the sole, from the ankle
  function step(q, pushing) {
    const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    const land = pushing ? 0.08 : 0.28, leave = pushing ? -0.5 : -0.3, mid = pushing ? -0.09 : 0;   // tilt on landing and on leaving the ground; centre of the step
    // height of the ankle when the lowest end of the sole touches the ground
    const height = t => ANKLE * Math.cos(t) - Math.min(HEEL * Math.sin(t), TOE * Math.sin(t));
    // foot on the ground, at the fraction u of its contact: it turns around the heel (toe up) or the toe (heel up), which stay still
    const ground = u => {
      const tilt = land * Math.max(0, 1 - u / 0.15) ** 2 + leave * smooth((u - 0.6) / 0.4), end = tilt > 0 ? HEEL : TOE;
      return { x: mid + STRIDE * (0.5 - u) + end * (1 - Math.cos(tilt)) - ANKLE * Math.sin(tilt), y: height(tilt), tilt };
    };
    const u = (((q / Math.PI - 0.5) % 2) + 2) % 2;                     // 0–1 on the ground, 1–2 in the air
    if (u <= 1) return ground(u);
    const v = u - 1, A = ground(1), B = ground(0);
    const tilt = leave + (land - leave) * smooth(v / 0.85);
    return { x: A.x + (B.x - A.x) * smooth(v), y: height(tilt) + 0.02 * Math.sin(Math.PI * v), tilt };
  }
  // same result as geometry(), starting from the positions of the joints (format described at the top of the file)
  function fromJoints(h, J) {
    const G = J.feet.map(f => legTo(h, J.hip, f));
    const B = J.hands.map(m => armTo(h, J.hip, J.lean, m));
    return { ay: -(J.hip - ANKLE + FOOT) * h, G, B, lean: J.lean, rp: FOOT * h };
  }
  // the inverse: positions of the joints of a named pose, for a person of height 1
  function joints(o) {
    const g = geometry(1, o), hip = -g.ay + ANKLE - FOOT, ci = Math.cos(g.lean), si = Math.sin(g.lean);
    return {
      lean: g.lean, hip,
      feet: g.G.map(L => ({ x: L.ankle.x, y: hip - L.ankle.y, tilt: L.tilt })),
      hands: g.B.map(A => ({ x: A.wrist.x * ci - A.wrist.y * si, y: hip - A.wrist.x * si - A.wrist.y * ci })),
      palm: o.pose === 'pushing' || o.pose === 'reaching' ? 1 : 0
    };
  }
  // every number of A moved towards the matching number of B by the fraction t
  function mixJoints(A, B, t) {
    if (typeof A === 'number') return A + (B - A) * t;
    if (Array.isArray(A)) return A.map((v, i) => mixJoints(v, B[i], t));
    return Object.fromEntries(Object.keys(A).map(k => [k, mixJoints(A[k], B[k], t)]));
  }
  // head 35 % larger than the body units, as in the collection's full figures
  const TS = 1.35;

  /* Bent limb as a single smooth outline (leg: hip-knee-ankle; arm: shoulder-elbow-wrist).
     P0, P1, P2 = root, joint, end; w0, w1, w2 = widths at those points.
     On each side the edges of the two segments would meet at a corner Q: instead of the corner we draw
     a curve tangent to both edges that starts r before Q and ends r after it, so the joint is rounded
     both outside (knee, elbow) and in the hollow. Rounded root, end cut straight. */
  function bentLimb(c, P0, P1, P2, w0, w1, w2, r, colour) {
    const dir = (A, B) => { const l = Math.hypot(B.x - A.x, B.y - A.y) || 1; return { x: (B.x - A.x) / l, y: (B.y - A.y) / l, l }; };
    const a = dir(P0, P1), b = dir(P1, P2);
    const side = s => {                                               // s = +1 or −1: the two sides of the limb
      const E0 = { x: P0.x - a.y * s * w0 / 2, y: P0.y + a.x * s * w0 / 2 };   // edge of the first segment: E0 → E1
      const E1 = { x: P1.x - a.y * s * w1 / 2, y: P1.y + a.x * s * w1 / 2 };
      const F1 = { x: P1.x - b.y * s * w1 / 2, y: P1.y + b.x * s * w1 / 2 };   // edge of the second: F1 → F2
      const F2 = { x: P2.x - b.y * s * w2 / 2, y: P2.y + b.x * s * w2 / 2 };
      const e = dir(E0, E1), f = dir(F1, F2), trial = e.x * f.y - e.y * f.x;
      // Q = intersection of the two edge lines (if they are almost parallel, the midpoint)
      let Q = { x: (E1.x + F1.x) / 2, y: (E1.y + F1.y) / 2 };
      if (Math.abs(trial) > 1e-3) {
        const t = ((F1.x - E0.x) * f.y - (F1.y - E0.y) * f.x) / trial;
        Q = { x: E0.x + e.x * t, y: E0.y + e.y * t };
      }
      const d = Math.min(r, e.l * 0.45, f.l * 0.45);                  // the curve does not go past half of the segments
      return { E0, F2, Q, A: { x: Q.x - e.x * d, y: Q.y - e.y * d }, B: { x: Q.x + f.x * d, y: Q.y + f.y * d } };
    };
    const L1 = side(1), L2 = side(-1);
    c.fillStyle = colour; c.beginPath();
    c.moveTo(L1.E0.x, L1.E0.y); c.lineTo(L1.A.x, L1.A.y); c.quadraticCurveTo(L1.Q.x, L1.Q.y, L1.B.x, L1.B.y);
    c.lineTo(L1.F2.x, L1.F2.y); c.lineTo(L2.F2.x, L2.F2.y);
    c.lineTo(L2.B.x, L2.B.y); c.quadraticCurveTo(L2.Q.x, L2.Q.y, L2.A.x, L2.A.y);
    c.lineTo(L2.E0.x, L2.E0.y); c.closePath(); c.fill();
    c.beginPath(); c.arc(P0.x, P0.y, w0 / 2, 0, Math.PI * 2); c.fill(); // rounded root (hip, shoulder)
  }
  /* Mitten hand: palm and fingers in a single elongated drop shape, with the thumb separate.
     In the hand's coordinates the wrist is at the origin and the hand points along +x; the thumb is on the −y side,
     which faces forwards when the arm hangs by the side. */
  function hand(c, x, y, ang, u, colour) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(u, u); c.fillStyle = colour;
    c.beginPath();
    c.moveTo(-2, -8); c.bezierCurveTo(14, -10.5, 33, -7, 34, 1);     // back of the hand, narrowing towards the fingertips
    c.bezierCurveTo(34, 8, 14, 10.5, -2, 8); c.closePath();          // palm
    c.ellipse(9, -9.5, 7.5, 4, -0.55, 0, Math.PI * 2);                // thumb
    c.fill(); c.restore();
  }

  /* ---- Torsos (without arms, which are drawn separately) ----
     Torso coordinates: origin at the hip, x forwards, figure units (u = pixels per unit);
     ys = shoulder height (negative). Smooth curves: rounded back, shoulder sloping down to the chest, slightly curved hem.
     layer = 'back' (drawn before the head: the hood) or 'front' (after the head: covers the neck).
     m = colour of the garment, light = off-white for shirts and lab coats.
     - 'tshirt': plain sweater;
     - 'hoodie': hoodie with the hood on the back, kangaroo pocket, drawstrings and waistband;
     - 'jacket': open jacket, hip length, with the shirt showing in front and the lapel;
     - 'labcoat': light lab coat down to mid-thigh, with the sweater (colour m) showing in front;
     - 'turtleneck': turtleneck sweater with a waistband. */
  const TORSOS = ['tshirt', 'hoodie', 'jacket', 'labcoat', 'turtleneck'];
  // torso outline, from the shoulders to the hem at height yb; "widen" = extra units per side at the hem
  function silhouette(c, u, ys, yb = 14, widen = 0) {
    const B = -34 - widen, F = 42 + widen;                       // ends of the hem: back and front
    const P = (x, y) => [x * u, y * u];
    c.beginPath();
    c.moveTo(...P(B, yb));
    c.bezierCurveTo(...P(B - 6, yb - 50), ...P(-39, ys + 30), ...P(-27, ys - 4));   // back, rounding towards the shoulder
    c.quadraticCurveTo(...P(-18, ys - 16), ...P(0, ys - 15));                         // top, behind the neck
    c.bezierCurveTo(...P(20, ys - 14), ...P(31, ys - 2), ...P(31, ys + 16));         // front shoulder
    c.bezierCurveTo(...P(31, ys + 60), ...P(F - 4, yb - 40), ...P(F, yb));           // chest and belly
    c.quadraticCurveTo(...P((B + F) / 2, yb + 7), ...P(B, yb));                        // hem, slightly curved
    c.closePath();
  }
  // free shape: f receives P(x, y) → pixels and traces the path; then it is filled with the given colour
  function shape(c, u, colour, f) {
    const P = (x, y) => [x * u, y * u];
    c.fillStyle = colour; c.beginPath(); f(P); c.closePath(); c.fill();
  }
  function torso(c, u, ys, kind, layer, m, light) {
    const sc = f => hex(m, f);
    if (layer === 'back') {
      if (kind === 'hoodie') shape(c, u, sc(0.8), P => {               // hood down, on the back
        c.moveTo(...P(-4, ys - 12));
        c.bezierCurveTo(...P(-30, ys - 24), ...P(-48, ys - 6), ...P(-42, ys + 18));
        c.bezierCurveTo(...P(-38, ys + 32), ...P(-22, ys + 28), ...P(-18, ys + 10));
      });
      return;
    }
    if (kind === 'labcoat') {
      c.fillStyle = light; silhouette(c, u, ys, 95, 6); c.fill();
      shape(c, u, m, P => {                                           // sweater under the lab coat
        c.moveTo(...P(12, ys - 14)); c.quadraticCurveTo(...P(28, ys - 12), ...P(30, ys + 14));
        c.quadraticCurveTo(...P(32, ys + 34), ...P(30, ys + 50)); c.quadraticCurveTo(...P(20, ys + 20), ...P(12, ys + 4));
      });
      shape(c, u, hex(light, 0.88), P => {                           // lapel
        c.moveTo(...P(4, ys - 14)); c.quadraticCurveTo(...P(16, ys - 8), ...P(19, ys + 12));
        c.quadraticCurveTo(...P(24, ys + 34), ...P(28, ys + 56)); c.quadraticCurveTo(...P(14, ys + 32), ...P(6, ys + 4));
      });
      shape(c, u, hex(light, 0.9), P => {                            // pocket
        c.moveTo(...P(14, 30)); c.quadraticCurveTo(...P(30, 27), ...P(46, 32)); c.lineTo(...P(46, 36)); c.quadraticCurveTo(...P(30, 31), ...P(14, 34));
      });
      return;
    }
    if (kind === 'jacket') {
      c.fillStyle = m; silhouette(c, u, ys, 28, 2); c.fill();
      shape(c, u, light, P => {                                      // shirt, between the two flaps of the jacket
        c.moveTo(...P(12, ys - 14)); c.quadraticCurveTo(...P(30, ys - 12), ...P(31, ys + 20));
        c.quadraticCurveTo(...P(36, -20), ...P(44, 28)); c.lineTo(...P(34, 28)); c.quadraticCurveTo(...P(24, -30), ...P(14, ys + 10));
      });
      shape(c, u, sc(0.78), P => {                                    // lapel
        c.moveTo(...P(4, ys - 14)); c.quadraticCurveTo(...P(17, ys - 8), ...P(20, ys + 10));
        c.quadraticCurveTo(...P(24, ys + 32), ...P(27, ys + 54)); c.quadraticCurveTo(...P(15, ys + 30), ...P(7, ys + 4));
      });
      return;
    }
    c.fillStyle = m; silhouette(c, u, ys); c.fill();
    if (kind === 'hoodie') {
      c.save(); silhouette(c, u, ys); c.clip();
      c.fillStyle = sc(0.85); c.fillRect(-60 * u, 5 * u, 120 * u, 20 * u);         // waistband (follows the curve of the hem)
      shape(c, u, sc(0.85), P => {                                    // kangaroo pocket
        c.moveTo(...P(6, -2)); c.lineTo(...P(6, -24)); c.quadraticCurveTo(...P(12, -38), ...P(30, -36));
        c.quadraticCurveTo(...P(44, -30), ...P(48, -2));
      });
      c.restore();
      c.strokeStyle = light; c.lineWidth = 2.5 * u; c.lineCap = 'round';           // hood drawstrings
      c.beginPath();
      c.moveTo(16 * u, (ys - 10) * u); c.quadraticCurveTo(19 * u, (ys + 6) * u, 17 * u, (ys + 22) * u);
      c.moveTo(22 * u, (ys - 10) * u); c.quadraticCurveTo(26 * u, (ys + 4) * u, 25 * u, (ys + 18) * u);
      c.stroke();
    } else if (kind === 'turtleneck') {
      shape(c, u, sc(0.88), P => {                                    // soft high collar
        c.moveTo(...P(-12, ys - 8)); c.quadraticCurveTo(...P(-14, ys - 28), ...P(4, ys - 30));
        c.quadraticCurveTo(...P(22, ys - 31), ...P(24, ys - 10)); c.quadraticCurveTo(...P(6, ys - 4), ...P(-12, ys - 8));
      });
      c.save(); silhouette(c, u, ys); c.clip(); c.fillStyle = sc(0.88); c.fillRect(-60 * u, 7 * u, 120 * u, 20 * u); c.restore(); // waistband
    }
  }

  /* ---- Shoes, in figure units: heel on the left, toe on the right, sole at y = 40, ankle at (11, 22) ---- */
  // pointed shoe, with the collection's outline
  const SHOE = new Path2D('M0,40 L1,19 L22,19 C31.96,26 44.96,31.67 61,36 L61,40 L23,40 L10,38 L10,40 L0,40 Z');
  // tennis shoe: a single outline without a heel, with the upper high on the ankle and a round, raised toe
  const TENNIS = new Path2D('M0,40 L0,18 Q0,13 6,13 L23,13 C30,17 38,20 47,22 Q61,24 64,31 Q66,40 58,40 Z');
  // skate blade under the shoe (10 units tall): supports and blade with a rounded tip
  const BLADE = new Path2D('M6,40 L12,40 L12,46 L46,46 L46,40 L52,40 L52,46 L60,46 Q66,46 66,50 L0,50 L0,46 L6,46 Z');

  function draw(c, x, y, h, o = {}) {
    const K = Drawings.colours(), g = geometry(h, o);
    const u = h / 430;                                                // pixels per unit
    const skin = o.skin || '#b28b67';
    const shirt = col(K, o.shirt || 'fabric'), trousers = col(K, o.trousers || 'fabric2');
    const light = hex(K.light);                                     // off-white for shirts and lab coats (darker in the dark theme)
    const sleeve = (o.torso === 'labcoat') ? light : shirt;        // the sleeves have the colour of the outer garment
    const shoes = col(K, o.shoes || 'rubber'), hair = col(K, o.hair || 'hair');
    const dark = v => hex(v, 0.82);                                 // limbs behind the body, slightly darker
    c.save();
    // the sole is 18 units below the ankle (28 with skates): the figure is raised so it rests on the ground
    c.translate(x, y - ((o.skates ? 28 : 18) * u - g.rp)); c.scale(o.dir || 1, 1);
    const ay = g.ay;
    // one leg: shoe (it turns around the ankle, independently of the shin), then thigh and shin in a single outline
    const leg = (L, far) => {
      const p = far ? dark(trousers) : trousers, cx = L.ankle.x, cy = ay + L.ankle.y;
      c.save(); c.translate(cx, cy); c.rotate(-L.tilt); c.scale(u, u); c.translate(-11, -22);
      if (o.skates) { c.fillStyle = far ? dark(hex(K.metal)) : hex(K.metal); c.fill(BLADE); }
      c.fillStyle = far ? dark(shoes) : shoes;
      c.fill(o.shoe === 'tennis' ? TENNIS : SHOE);
      c.restore();
      // the trouser hem is straight and extended by 4 units to cover where the shoe joins
      const ls = Math.hypot(cx - L.knee.x, cy - ay - L.knee.y) || 1, ex = (cx - L.knee.x) / ls * 4 * u, ey = (cy - ay - L.knee.y) / ls * 4 * u;
      bentLimb(c, { x: 0, y: ay }, { x: L.knee.x, y: ay + L.knee.y }, { x: cx + ex, y: cy + ey }, 50 * u, 34 * u, 26 * u, 40 * u, p);
    };
    // one arm: hand, then sleeve (covering the wrist)
    const arm = (A, far) => {
      const m = far ? dark(sleeve) : sleeve;
      const dx = A.wrist.x - A.elbow.x, dy = A.wrist.y - A.elbow.y, L = Math.hypot(dx, dy) || 1;
      // when pushing (or stretching the arms) the palm rests on the object: the hand turns up instead of continuing the forearm
      const along = Math.atan2(dy, dx), palm = typeof o.pose === 'object' ? o.pose.palm : 0;
      const am = o.pose === 'pushing' ? -1.35 - g.lean : o.pose === 'reaching' ? -1.25 : along + (-1.35 - g.lean - along) * palm;
      hand(c, A.wrist.x - dx / L * 2 * u, A.wrist.y - dy / L * 2 * u, am, u, far ? dark(skin) : skin);
      bentLimb(c, A.sp, A.elbow, A.wrist, 28 * u, 22 * u, 20 * u, 28 * u, m);
    };
    // torso, head and arms rotate with the tilt around the hip
    const above = f => { c.save(); c.translate(0, ay); c.rotate(g.lean); f(); c.restore(); };
    // order: back arm and leg, front leg, hood, head, pelvis, torso, front arm
    above(() => arm(g.B[1], true));
    leg(g.G[1], true);
    leg(g.G[0], false);
    above(() => {
      const ys = -0.295 * h / u, kind = o.torso || 'tshirt';          // ys = shoulder height (units)
      torso(c, u, ys, kind, 'back', shirt, light);
      // the head has the base of the neck at (66, 104) in its file: move it above the shoulders; the torso then covers the neck
      c.save(); c.translate(2 * u, (ys + 10) * u); c.scale(u * TS, u * TS); c.translate(-66, -104);
      head(c, o.head, skin, hair); c.restore();
      c.fillStyle = trousers;                                            // pelvis: joins the two thighs
      c.beginPath(); c.roundRect(-27 * u, -10 * u, 54 * u, 30 * u, 12 * u); c.fill();
      torso(c, u, ys, kind, 'front', shirt, light);
    });
    above(() => arm(g.B[0], false));
    c.restore();
  }
  /* Position of the frontmost hand relative to the feet (px; x in the direction the person faces).
     When pushing or stretching the arms it is the palm (17 or 20 units ahead of the wrist), otherwise the centre of the hand,
     15 units past the wrist along the forearm. */
  function handPoint(h, o = {}) {
    const g = geometry(h, o), A = g.B[0], ci = Math.cos(g.lean), si = Math.sin(g.lean), u = h / 430;
    let mx = A.wrist.x, my = A.wrist.y, palm = 0;
    if (o.pose === 'pushing') palm = 17 * u;                         // horizontal, whatever the tilt of the torso
    else if (o.pose === 'reaching') palm = 20 * u;
    else { const dx = A.wrist.x - A.elbow.x, dy = A.wrist.y - A.elbow.y, L = Math.hypot(dx, dy) || 1; mx += dx / L * 15 * u; my += dy / L * 15 * u; }
    // the upper part is rotated by "lean" around the hip (0, ay); the figure is raised so the shoes rest on the ground
    return { x: -my * si + mx * ci + palm, y: g.ay + mx * si + my * ci - ((o.skates ? 28 : 18) * u - g.rp) };
  }
  /* Faded person (silhouettes left behind): opacity a (0–1). With the opacity applied to each shape the overlapping
     parts would show; so the figure is drawn solid on a hidden canvas, which is then copied with transparency. */
  let canvas = null;
  function faded(c, x, y, h, o, a) {
    const T = c.getTransform(), k = Math.hypot(T.a, T.b);            // device pixels per figure pixel
    const w = Math.ceil(1.2 * h * k), hh = Math.ceil(1.25 * h * k), base = Math.ceil(0.08 * h * k);
    if (!canvas) canvas = document.createElement('canvas');
    if (canvas.width < w || canvas.height < hh) { canvas.width = Math.max(w, canvas.width); canvas.height = Math.max(hh, canvas.height); }
    const t = canvas.getContext('2d');
    t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, canvas.width, canvas.height);
    t.setTransform(k, 0, 0, k, w / 2, hh - base);
    draw(t, 0, 0, h, o);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a;
    c.drawImage(canvas, 0, 0, w, hh, T.a * x + T.c * y + T.e - w / 2, T.b * x + T.d * y + T.f - (hh - base), w, hh);
    c.restore();
  }
  /* Two skaters, hA and hB metres tall, who push each other away on the ice (chapters on dynamics and on momentum).
     During the push their hips move apart by "opening" metres. Both stretch by the same fraction of their own height,
     so the distance from hip to palm goes from s0 to s1 (fractions of the height); the palms meet at height y above the ice.
     Returns {s0, s1, upright: pose before and after the push, pushing(h, k): pose of the skater h metres tall,
     with k = 0 elbows bent, k = 1 arms stretched}. The poses are in the format of People.joints. */
  function pushOff(hA, hB, opening) {
    /* Proportions of the body, as fractions of the height: shoulder above the hip, length of the straight arm
       (a hair less, so the elbow never locks), from the wrist to the palm (forwards), height added by the skate blades */
    const TORSO = 0.295, ARM = 0.338, PALM = 0.022, BLADE_H = 10 / 430;
    const CROUCH = 0.47;                                              // height of the hip during the push
    const stretch = opening / (hA + hB);
    // tilt of the torso (rad) at the end and at the start: the torso does almost half of the stretch, the arms the rest
    const lean1 = 0.2 + 1.3 * stretch, lean0 = lean1 - 1.6 * stretch;
    const shoulder = CROUCH + TORSO * Math.cos(lean1) + BLADE_H;
    const y = 0.96 * shoulder * (hA + hB) / 2;                        // halfway between the two shoulders, slightly lower
    // farthest reach of a skater: the straight arm slopes up or down to the common height of the palms
    const farthest = h => TORSO * Math.sin(lean1) + Math.sqrt(ARM ** 2 - (y / h - 0.04 - shoulder) ** 2) + PALM;
    const s1 = Math.min(farthest(hA), farthest(hB)), s0 = s1 - stretch;
    // skates flat on the ice, one ahead and one behind (gap) of the point at distance x from the hip
    const feet = (x, gap) => [{ x: x - gap, y: ANKLE, tilt: 0 }, { x: x + gap, y: ANKLE, tilt: 0 }];
    function pushing(h, k) {
      const lean = lean0 + (lean1 - lean0) * k;
      const wrist = { x: s0 + (s1 - s0) * k - PALM, y: y / h - BLADE_H - 0.04 };   // the hand points up: its centre is 0.04 above the wrist
      return { lean, hip: CROUCH, palm: 1, feet: feet(0.2 * lean, 0.07), hands: [wrist, wrist] };   // feet under the centre of mass
    }
    return { s0, s1, pushing, upright: { ...joints({ pose: 'standing' }), hip: 0.51, feet: feet(0, 0.045) } };
  }
  // a hand on its own: wrist at (x, y), fingers in direction ang (radians), h/430 pixels per unit as in a person h tall
  const drawHand = (c, x, y, ang, h, skin = '#b28b67') => hand(c, x, y, ang, h / 430, skin);
  return { draw, faded, hand: handPoint, joints, mixJoints, pushOff, drawHand, HEADS, TORSOS };
})();
