// Original chamber score for 三境寻迹. Each string is one bar, in eighth notes.
// D5:2 holds for two eighths, - is a rest, and D4+A4 plays both pitches together.
// Unwritten beats at the end of a bar are rests. Dynamics are relative, per bar.
window.TracesScore = {
  ridge: {
    // Snow ridge: D major, 6/8. Piano calls across the slope; flute answers.
    eighth: 60 / 60 / 3, beats: 6, pulse: 3,
    dynamics: [.93,.88,.95,.79, .94,1,.91,.76, .90,.96,1,.87, 1,.95,.88,.75],
    parts: {
      piano: {level: .84, bars: [
        'D5:2 A4 E5 F#5:2', 'A5:3 G5:2 E5', 'F#5:2 D5 B4:2 A4', 'C#5:3 -:2 A4',
        'D5:2 A4 F#5 G5:2', 'B5:2 A5 G5:2 D5', 'E5:3 G5 F#5 E5', 'C#5:3 -:3',
        'B3+F#4:2 - D5:2', '-:2 A4 C#5:2', 'G3+D4:2 - B4:2', 'A3+E4:3 - E5',
        'F#5:2 A5 D6:2 A5', 'B5:2 G5 E5:2 D5', 'C#5:2 E5 A4:2 C#5', 'D5:4'
      ]},
      harp: {level: .48, bars: [
        'D4:2 A4 - F#4 A4', 'G3:2 D4 - B4 D5', 'B3:2 F#4 - D5', 'A3:2 E4 - A4',
        'F#3:2 A3 D4:2 A4', 'G3:2 D4 B4:2 G4', 'E4:2 B4 - G4 B4', 'A3:2 E4 A4:2',
        'B3 F#4 D5 - A4', 'A3 C#4 F#4 - C#5', 'G3 D4 B4 - D5', 'A3:2 E4 - B4 C#5',
        'D4:2 A4 - F#4 A4', 'G3:2 D4 - B4 D5', 'A3 E4 G4 - C#5', 'D4:2 A4 D5:2'
      ]},
      flute: {level: .73, bars: [
        '', '-:4 D5:2', '', '- A4:2 B4 C#5:2',
        '', '', '-:3 B4:2 A4', 'E5:3 D5 C#5',
        'F#5:3 E5 D5 B4', 'C#5:2 E5 A5:3', 'G5:2 F#5 D5 E5:2', 'C#5:3 - E5',
        '', 'D5:3 - B4:2', 'A4:3 E5:2', 'F#5:2 E5 D5:3'
      ]},
      cello: {level: .48, bars: [
        'D3:2', 'G2:2 - D3', 'B2:2', 'A2:2', 'F#2:2 - A2', 'G2:2', 'E3:2 - B2', 'A2:2',
        'B2:2 - F#3', 'A2:2', 'G2:2 - D3', 'A2:2', 'D3:2', 'G2:2 - B2', 'A2:2 - E3', 'D3:3'
      ]}
    }
  },
  road: {
    // Old trade road: E Dorian, 4/4. Harp pickups against short cello offbeats.
    eighth: 60 / 106 / 2, beats: 8, pulse: 2,
    dynamics: [.94,.88,.98,.85, .97,1,.96,.87, .96,.90,.98,.88, 1,.98,.91,.81],
    parts: {
      harp: {level: .83, bars: [
        '- B4 D5:1.5 E5:0.5 G5:2 E5:2', 'F#5:2 - A5 F#5 E5 D5:2',
        'B4:3 D5 E5:2 C#5 B4', 'A4:2 -:2 B4 D5 F#5:2',
        'E4 B4 - G4 B4:2 - E5', 'A3 E4 A4 - C#5:2 B4 A4',
        'G3 D4 G4 - B4 D5:2', 'B3 F#4 - A4 D#5:2',
        '- B4 G5:2 F#5:1.5 E5:0.5 D5:2', 'C#5 E5 A5:3 - G5 E5',
        'B4:2 D5 B4 A4:2 G4 A4', 'F#4:2 -:2 A4 B4 D#5:2',
        'E5:2 - B5 G5:2 E5 D5', 'C#5:2 E5 A5:2 G5 E5 C#5',
        'B4:2 F#5 D#5 B4:2 A4 F#4', 'E4:2 B4 E5:3'
      ]},
      cello: {level: .67, bars: [
        'E3:2 - B2 -:2 D3', 'D3:2 - A2 - D3 - A2', 'A2:2 - E3 -:2 B2', 'B2:2 - F#3 -:2 D#3',
        'E3:2 - B2 - E3 - D3', 'A2:2 - E3 -:2 C#3', 'G2:2 - D3 - G2 - A2', 'B2:2 - F#3',
        'E3:2 - B2 -:2 D3', 'A2:2 - E3 - A2 - C#3', 'G2:2 - D3 -:2 B2', 'B2:2 - F#3 -:2 D#3',
        'E3:2 - B2 - G3 - E3', 'A2:2 - E3 -:2 C#3', 'B2:2 - F#3 - A2 - B2', 'E3:3 - B2'
      ]},
      piano: {level: .50, bars: [
        '-:2 G4+B4:2 -:2 F#4', '-:3 F#4+A4:2', '-:2 A3+E4:2 -:2 C#5', '-:2 A3+D#4:2 -:2 F#4',
        'E4:2 -:2 G4+B4:2', 'C#4:2 -:2 A4+E5:2', 'G3+D4:2 -:3 B4', 'F#3+B3:2 - A4 D#5:2',
        '-:2 G4+B4:2 -:2 E4', '-:3 E4+A4:2', 'G3+D4:2 -:2 B4:2', '-:2 D#4+A4:2 -:2 F#4',
        '-:2 G4+B4:2 -:2 B4', 'A3+E4:2 -:2 A4:2', 'B3+F#4:2 -:2 D#4+A4:2', 'E4+G4:4'
      ]},
      flute: {level: .80, bars: [
        '', '', '-:4 E5:2 D5:2', 'B4:3',
        'G5:3 F#5 E5:2 B4:2', 'A4:2 C#5 E5 F#5:3 E5', 'D5:2 G5 B5:2 A5 G5:2', 'F#5:3 D#5 B4:2',
        '', '-:5 C#5 E5:2', '', 'B4:2 D#5 F#5 A5:2 F#5:2',
        'G5:4 - B4 D5:2', 'E5:3 - C#5:2', 'F#5:2 E5 D#5 B4:3', 'G5:2 F#5 E5:4'
      ]}
    }
  },
  nightRoad: {
    // Sundial at night: B minor, 3/4, with breathing space between phrases.
    eighth: 60 / 74 / 2, beats: 6, pulse: 2,
    dynamics: [.80,.88,.92,.78, .86,.94,.99,.81, .92,.86,.78,.72],
    parts: {
      flute: {level: .77, bars: [
        '- F#5:3 E5 D5', 'C#5:2 B4:3', '- D5 E5 F#5:3', 'A5:3 -:3',
        'G5:2 F#5 E5:2 B4', 'D5:3 C#5 B4:2', 'E5:2 G5 B5:2 A5', 'F#5:4',
        '', '-:4 A4 B4', 'C#5:3 E5:2', 'D5:2 B4:4'
      ]},
      piano: {level: .70, bars: [
        'B3:2 - F#4 D5:2', 'A3:2 - E4', 'G3:2 D4 - B4', 'D4:3 - F#4 A4',
        'E4:2 - B4:2', 'B3:2 - D4 F#4', 'G3:2 - D4 G4 B4', 'F#3:2 C#4 A#4:2',
        'B4:2 F#5 D5 C#5:2', 'A4:2 D5 E5 F#5:2', 'C#4:2 - A#4:2', 'B3+F#4:3'
      ]},
      harp: {level: .45, bars: [
        '', '-:3 E5 B4', '-:4 D5 E5', 'F#5:2 E5 D5:2', '', '-:4 F#4 A4',
        '', '-:3 C#5 F#5', 'B3:2 - F#4', 'D4:2 - A4', 'F#3:2 C#4 - F#4', 'B3 F#4 B4:3'
      ]},
      cello: {level: .38, bars: [
        'B2:2', '', 'G2:2', 'D3:2', 'E3:2', '', 'G2:2', 'F#2:2', 'B2:2', 'D3:2', 'F#2:2', 'B2:2'
      ]}
    }
  },
  spring: {
    // Dry channels: G major, 3/4. Longer flute lines over a moving piano bass.
    eighth: 60 / 86 / 2, beats: 6, pulse: 2,
    dynamics: [.91,.97,.90,.84, .93,1,.98,.85, .99,.95,.90,.78],
    parts: {
      flute: {level: .82, bars: [
        'B4:2 D5 G5:3', 'F#5:3 E5 D5:2', 'G5:2 B5 A5 G5:2', 'E5:4',
        'D5:2 G5 B5:3', 'A5:2 F#5 E5 D5:2', 'C5:2 E5 G5:2 E5', 'F#5:3 - D5:2',
        'G5:3 F#5 E5 D5', '- E5 A5:2 G5 E5', 'F#5:2 E5 D5 A4:2', 'B4:2 G4:4'
      ]},
      piano: {level: .72, bars: [
        'G3:2 D4 B4:2', 'F#3:2 A3 D4:2 A4', 'E3:2 B3 G4:2', 'C4:2 G4 B4 C5:2',
        'B3:2 D4 G4:2', 'A3:2 D4 F#4:2', 'C4:2 G4 - C5', 'D4:2 A4 C5:2',
        'G3:2 D4 G4 B4 D5', 'C4:2 E4 A4:2', 'D4:2 A4 C5 F#4:2', 'G3+D4:3 - B4:2'
      ]},
      harp: {level: .48, bars: [
        '', '-:3 A4 D5 F#5', '', '- G4 B4 D5 C5:2', '-:4 B4 D5', '', 'G4:2 - C5 E5', 'A4:2 D5 F#5 A5:2',
        '', '-:3 E5 G5 A5', 'A4:2 F#5 E5 D5:2', 'G4 D5 G5:3'
      ]},
      cello: {level: .44, bars: [
        'G2:2', 'F#2:2', 'E3:2', 'C3:3', 'B2:2', 'D3:2', 'C3:2 - G2', 'D3:3',
        'G2:2 - D3', 'A2:2', 'D3:2 - A2', 'G2:3'
      ]}
    }
  }
};
