/* Layouts to start from */
const SAMPLES = {
"Main radio": String.raw`// Main radio screen

color NAVY  = #001848;
color DARK  = #20242C;
color AMBER = #FFB000;
color SKY   = #40A0FF;

// The user changes these in the Layout menu
setting large_names { label: "Large names";         type: switch; default: on; }
setting meter       { label: "Signal meter";        type: choice; values: bar, number, none; default: bar; }
setting low_voltage { label: "Low voltage alert";   type: number; min: 9.0; max: 13.0; step: 0.1; default: 11.8; }
setting main_col    { label: "Main colour";         type: color;  default: AMBER; }

// Colours by the state of a VFO
color rxfreq_col(vfo) {
  squelch_open:   GREEN;
  squelch_closed: WHITE;
  scanning:       SKY;
  scan_monitor:   PURPLE;
  transmit:       RED;
  default:        GRAY;
}

font small { height: 18; weight: 1.5; }
font label { height: 20; width: 18; weight: 2; }
font name  { height: 24; weight: 2; }
font line  { height: 28; width: 25.2; weight: 3; }
font title { height: 48; weight: 4; }
font freq  { height: 66; width: 57; weight: 7; }
font tail  { height: 36; width: 32; weight: 3.5; }
font huge  { height: 80; width: 64; weight: 8; }

// The bar along the top. It turns red on transmit
view status {
  box  { width: 320; height: 25; fill: active.state == transmit ? RED : NAVY; }
  if (active.state == transmit) {
    text { x: 6;  y: 2; font: small; value: "TX " + tx_time + " s"; }
  } else {
    text { x: 6;  y: 2; font: small; value: active.modulation + " " + active.bandwidth; }
  }
  text { x: 160; y: 2; font: small; align: center; value: time; }
  text { x: 314; y: 2; font: small; align: right; value: voltage + "V"; decimals: 1;
         color: active.state == transmit ? WHITE : voltage < setting.low_voltage ? RED : AMBER; }
}

view signal(vfo) {
  if (setting.meter == bar) {
    bar { x: 6; y: 6; width: 240; height: 14; value: vfo.smeter; min: 0; max: 9; color: GREEN; background: DARK; }
  }
  if (setting.meter != none) {
    text { x: 314; font: label; align: right; color: GRAY; value: "S" + vfo.smeter; }
  }
}

// Levels of detail for a VFO
view full(vfo) {
  text { x: 6; font: name; color: setting.main_col; value: vfo.letter; }
  text { x: 314; y: 2; font: label; align: right; color: GRAY; value: vfo.rx_tone; }
  if (vfo.mode == channel && setting.large_names) {
    text { x: 6;   y: 34;  width: 308; font: huge; align: center; color: rxfreq_col(vfo); value: vfo.channel_name; narrow: on; }
    text { x: 160; y: 128; font: line; align: center; value: "Ch " + vfo.channel_number + "   " + vfo.rx_frequency; }
  } else {
    row {
      x: 4; y: 42; width: 312; align: center; narrow: on;
      text { font: freq; color: rxfreq_col(vfo); value: vfo.rx_frequency; decimals: 3; }
      text { font: tail; color: rxfreq_col(vfo); value: vfo.rx_frequency_part; from: 4; to: 5; }
    }
    text { x: 160; y: 128; font: line; align: center; value: vfo.modulation + " " + vfo.bandwidth; }
  }
  signal(vfo) { y: 184; }
}

view large(vfo) {
  text { x: 314; y: 2; font: label; align: right; color: GRAY; value: vfo.rx_tone; }
  if (vfo.mode == channel && setting.large_names) {
    text { x: 6;   y: 0;  font: name;  color: setting.main_col; value: vfo.letter + "  Ch " + vfo.channel_number; }
    text { x: 6;   y: 28; width: 308; font: title; align: center; color: rxfreq_col(vfo); value: vfo.channel_name; scroll: on; }
    text { x: 160; y: 81; font: line;  align: center; value: vfo.rx_frequency; }
  } else {
    text { x: 6;   y: 0;  font: name; color: setting.main_col; value: vfo.letter; }
    row {
      x: 4; y: 35; width: 312; align: center; narrow: on;
      text { font: freq; color: rxfreq_col(vfo); value: vfo.rx_frequency; decimals: 3; }
      text { font: tail; color: rxfreq_col(vfo); value: vfo.rx_frequency_part; from: 4; to: 5; }
    }
  }
  signal(vfo) { y: 116; }
}

view half(vfo) {
  text { x: 6; font: name; color: setting.main_col; value: vfo.letter; }
  if (vfo.mode == channel) {
    text { x: 314; y: 4;  font: label; align: right; color: GRAY; value: "Ch " + vfo.channel_number; }
    text { x: 6;   y: 30; font: line; color: rxfreq_col(vfo); value: vfo.channel_name; width: 308; }
  } else {
    text { x: 6;   y: 30; font: line; color: rxfreq_col(vfo); value: vfo.rx_frequency; }
  }
}

view slim(vfo) {
  text { x: 6; font: line; color: GRAY; value: vfo.letter; }
  if (vfo.mode == channel) {
    text { x: 34; font: line; color: rxfreq_col(vfo); value: vfo.channel_name; width: 280; }
  } else {
    text { x: 34; font: line; color: rxfreq_col(vfo); value: vfo.rx_frequency; }
  }
}

// One, two or three VFOs, each making use of the space
screen main {
  status;
  if (vfo_count == 1) {
    area main(active)      { y: 28;  width: 320; height: 212; full(vfo); }
  } else if (vfo_count == 2) {
    area main(active)      { y: 28;  width: 320; height: 140; large(vfo); }
    area other(inactive1)  { y: 172; width: 320; height: 66;  half(vfo); }
  } else {
    area main(active)      { y: 28;  width: 320; height: 140; large(vfo); }
    area second(inactive1) { y: 170; width: 320; height: 34;  slim(vfo); }
    area third(inactive2)  { y: 205; width: 320; height: 34;  slim(vfo); }
  }
}
`,
"Three fixed VFOs": String.raw`// Three VFOs that stay in place

color NAVY  = #001848;
color DARK  = #20242C;
color AMBER = #FFB000;
color SKY   = #40A0FF;

// The user changes these in the Layout menu
setting low_voltage { label: "Low voltage alert";   type: number; min: 9.0; max: 13.0; step: 0.1; default: 11.8; }
setting main_col    { label: "Main colour";         type: color;  default: AMBER; }

// Colours by the state of a VFO
color rxfreq_col(vfo) {
  squelch_open:   GREEN;
  squelch_closed: WHITE;
  scanning:       SKY;
  scan_monitor:   PURPLE;
  transmit:       RED;
  default:        GRAY;
}

font small { height: 18; weight: 1.5; }
font label { height: 20; width: 18; weight: 2; }
font name  { height: 24; weight: 2; }
font line  { height: 28; width: 25.2; weight: 3; }

// The bar along the top. It turns red on transmit
view status {
  box  { width: 320; height: 25; fill: active.state == transmit ? RED : NAVY; }
  if (active.state == transmit) {
    text { x: 6;  y: 2; font: small; value: "TX " + tx_time + " s"; }
  } else {
    text { x: 6;  y: 2; font: small; value: active.modulation + " " + active.bandwidth; }
  }
  text { x: 160; y: 2; font: small; align: center; value: time; }
  text { x: 314; y: 2; font: small; align: right; value: voltage + "V"; decimals: 1;
         color: active.state == transmit ? WHITE : voltage < setting.low_voltage ? RED : AMBER; }
}

view half(vfo) {
  text { x: 6; font: name; color: setting.main_col; value: vfo.letter; }
  if (vfo.mode == channel) {
    text { x: 314; y: 4;  font: label; align: right; color: GRAY; value: "Ch " + vfo.channel_number; }
    text { x: 6;   y: 30; font: line; color: rxfreq_col(vfo); value: vfo.channel_name; width: 308; }
  } else {
    text { x: 6;   y: 30; font: line; color: rxfreq_col(vfo); value: vfo.rx_frequency; }
  }
}

screen main {
  status;
  area top(a)    { y: 28;  width: 320; height: 68; half(vfo); }
  area middle(b) { y: 98;  width: 320; height: 68; half(vfo); }
  area bottom(c) { y: 168; width: 320; height: 68; half(vfo); }
}
`,
"Shapes": String.raw`// Boxes, circles and literal text

color PANEL = #20242C;
color SKY   = #40A0FF;

font small { height: 18; weight: 1.5; }
font big   { height: 40; weight: 4; }

color lamp(vfo) {
  squelch_open: GREEN;
  scanning:     SKY;
  transmit:     RED;
  default:      GRAY;
}

screen shapes {
  // filled, outlined and both, square corners
  box  { x: 8;   y: 8; width: 68; height: 44; fill: SKY; }
  box  { x: 88;  y: 8; width: 68; height: 44; outline: SKY; line_width: 2; }
  box  { x: 168; y: 8; width: 68; height: 44; fill: PANEL; outline: SKY; line_width: 2; }
  box  { x: 248; y: 8; width: 64; height: 44; corner: 12; fill: PANEL; outline: ORANGE; line_width: 3; }

  // the same for circles
  circle { x: 42;  y: 88; radius: 26; fill: SKY; }
  circle { x: 122; y: 88; radius: 26; outline: SKY; line_width: 2; }
  circle { x: 202; y: 88; radius: 26; fill: PANEL; outline: SKY; line_width: 4; }
  text   { x: 202; y: 76; align: center; font: small; value: "FM"; }

  // a lamp that follows the state of the active VFO
  circle { x: 280; y: 88; radius: 20; fill: lamp(active); outline: WHITE; line_width: 2; }

  // a panel with text on it, and a badge that only shows on transmit
  box  { x: 8;  y: 130; width: 304; height: 100; corner: 14; fill: PANEL; outline: lamp(active); line_width: 3; }
  text { x: 24; y: 140; font: small; value: "Frequency"; }
  text { x: 24; y: 170; font: big;   value: active.rx_frequency; decimals: 4; }
  if (active.state == transmit) {
    box  { x: 238; y: 140; width: 60; height: 28; corner: 14; fill: RED; }
    text { x: 268; y: 142; align: center; font: small; value: "TX"; }
  }
}
`,
"Blank": String.raw`// Start here. Ctrl+Space lists what can go at the cursor

font big { height: 48; weight: 4; }

screen main {
  text { x: 10; y: 20; width: 300; font: big; align: center; value: active.rx_frequency; }
}
`
};
if (typeof module !== 'undefined') module.exports = SAMPLES;
