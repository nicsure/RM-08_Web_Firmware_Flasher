# nicFW RM-08 screen layout language

27 Dec 2026 · @Marcus

Layouts are written in a language that reads like C. A web page or PC tool turns the text into compact data, and the radio draws from that data. Two sample screens with their settings come to 2,737 bytes.

This is a draft. A PC prototype runs everything below using the real nicFW font and text code, and nothing has been added to the firmware yet.

The [layout designer](https://claude.ai/artifact/CmfTNcnPBSqDWaBw6UcoHi) is a web page for trying layouts. It shows the display as you type, with controls for the state of a pretend radio. The work is on the main radio mode first, and other modes come later.

## The style of the language

```
font title { height: 48; weight: 4; }

text {
  x: 160;  y: 27;  align: center;
  font: title;  color: rxfreq_col(vfo);
  value: vfo.channel_name;
}
```

- Blocks use braces, and every value is a named property ending in a semicolon. Properties can be in any order, and `x` and `y` are 0 if left out.
- The elements so far are `text`, `icon`, `row`, `box`, `circle`, `bar` and `meter`.
- `value` can join pieces with `+`, such as `"Ch " + vfo.channel_number`. `decimals` sets the decimal places.
- A `font` names a height, width and weight. An element can instead set `font_height`, `font_width` and `font_weight` itself.
- `//` and `/* */` are comments.

## Text, boxes and circles

```
text   { x: 24; y: 140; font: small; value: "Frequency"; }

box    { x: 8; y: 8; width: 68; height: 44; fill: SKY; }
box    { x: 8; y: 130; width: 304; height: 100; corner: 14;
         fill: PANEL; outline: lamp(active); line_width: 3; }

circle { x: 122; y: 88; radius: 26; outline: SKY; line_width: 2; }
circle { x: 280; y: 88; radius: 20; fill: lamp(active); outline: WHITE; line_width: 2; }
```

- **Literal text** goes in quotes, alone or joined to live values.
- **Boxes and circles** take a `fill`, an `outline` or both. An outline can have any `line_width`, and is 1 pixel wide if none is given.
- **Colours** can come from colour functions and settings, as with text. Here `lamp` is a colour function, so the circle works as a status lamp.
- **A box’s** `x` and `y` are its top left corner, and `corner` rounds its corners. **A circle’s** are its centre.

The prototype drew this screen while receiving and on transmit. The TX badge is a box and text inside an `if`.

![Boxes and circles, filled, outlined and both, with a round lamp and a rounded panel that turn from green to red on transmit](images/image-de9e727ab7132436.png)

Elements are drawn in the order they are written, so text placed after a filled shape sits on top of it. If the shape changes colour, whatever lies on it is redrawn too. Text must fit inside the shape, and a round shape must sit on a single background colour, because its smooth edges blend into it.

## Icons

An icon takes the same position, font and colour properties as text, and sits on the same line as text of the same font. Its value is either the name of an icon or a VFO field.

```
icon { x: 6;  y: 40; font: name; color: RED; value: no_transmit; }   // always this icon
icon { x: 30; y: 40; font: name; value: vfo.mode; }                  // follows the VFO's mode

row {
  x: 6; y: 2;
  text { font: small; value: active.bandwidth + " "; }
  icon { font: small; value: active.tx_power; }
}
```

| VFO field | Icon shown |
| --- | --- |
| `mode` | `frequency_mode`, `channel_mode` or `group_mode` |
| `tx_power` | `power_0` to `power_6` |
| `state` | `receive` when the squelch is open, `scan` for both scanning states, `transmit`, otherwise nothing |
| `rx_tone`, `tx_tone`, `heard_tone` | `ctcss`, `dcs`, or nothing without a tone |
| `busy_lock`, `reversed`, `scramble` | The icon of that name when on, nothing when off |

![The Icons sample: the top row follows the active VFO, and below it is every icon, with power levels 0 to 6 in the last blue row](images/image-e025fc1969e6cbc6.png)

- All icons of a font are equally wide, so one can replace another without moving anything. An icon showing nothing keeps its place.
- `no_transmit` is another name for `power_0`.
- The radio stores icons by number. New icons are added at the end, so existing layouts keep working.

## Transmit power levels

`tx_power` is one of seven levels. In a text it shows the words in the last column.

| Level | In a condition | As text |
| --- | --- | --- |
| 0, transmit not permitted | `no_transmit` | No transmit |
| 1, zero power, for testing | `zero` | Zero |
| 2 | `very_low` | Very low |
| 3 | `low` | Low |
| 4 | `medium` | Medium |
| 5 | `high` | High |
| 6 | `very_high` | Very high |

The levels are in order, so `if (vfo.tx_power >= high)` covers the top two.

## Text width and scrolling

A text can be given a `width`. It then owns that much of the screen, starting at `x`, and `align` works inside it. When the text changes, whatever the old one leaves behind is blanked.

| Field | What happens to text that is too long |
| --- | --- |
| `width: 220;` | Characters that don’t fit are dropped |
| `width: 220; scroll: on;` | It scrolls until all of it has been shown, then starts again |
| `width: 220; narrow: on;` | The characters are made narrower until it all fits |

The prototype drew “Coventry Repeater GB3CF” each way in a 220-pixel width. The second line is a short name aligned right. The three views show the bottom line scrolling.

![A long name dropped, narrowed and scrolled inside the same width, at three moments](images/image-d335d52ffe65cb86.png)

- Text only scrolls if it is too long. It waits 1.5 seconds at the start and the end.
- `scroll: on` moves 3 characters a second, and `scroll: 6;` sets another speed, from 1 to 20.
- It moves one whole character at a time, because the text code doesn’t draw part of a character. Each move in the picture takes an estimated 5 ms. Smooth scrolling would need a change to the text code and much more drawing.
- If the text changes, scrolling starts from the beginning.
- Without a `width`, a text takes the room it needs, and `x` is its left edge, centre or right edge depending on `align`.

## VFO values and global values

Every live value is one of two types, and its name shows which.

| Type | How it is written | Examples |
| --- | --- | --- |
| VFO | the VFO’s name in front | `a.rx_frequency`, `active.smeter` |
| Global | no VFO in front | `voltage`, `time` |

The stored channel properties use the same names in layouts: `channel_number` (1 to 999), `channel_name`, `rx_frequency`, `tx_frequency`, `rx_tone`, `tx_tone`, `modulation`, `bandwidth`, `busy_lock`, `tx_power`, `reversed`, `scramble`, `pttid` and `pttid_type`. A VFO also has its group’s number and name, described under Group mode below.

## Frequencies, whole or in parts

A frequency can be shown as it is, cut to fewer decimal places, or in parts.

| Written as | 446.00625 MHz shows as |
| --- | --- |
| `value: vfo.rx_frequency;` | 446.00625 |
| `value: vfo.rx_frequency; decimals: 3;` | 446.006 |
| `value: vfo.rx_frequency_part; from: 4; to: 5;` | 25 |
| `value: vfo.rx_frequency_part; from: 1; to: 3;` | 006 |
| `value: vfo.rx_frequency_part; from: 0; to: 0;` | 446 |

`from` and `to` count decimal places, with 0 for the MHz digits. `to` is 5 if left out. Digits are cut off and never rounded, so the parts always add up to the real frequency.

A `row` puts texts side by side on one baseline, so small digits sit against large ones wherever the large ones end:

```
row {
  x: 4;  y: 42;  width: 312;  align: center;  narrow: on;
  text { font: freq; value: vfo.rx_frequency; decimals: 3; }
  text { font: tail; value: vfo.rx_frequency_part; from: 4; to: 5; }
}
```

Each text in a row has its own font and colour. The row is aligned as one piece. It can have a `width` too, and `narrow` helps if a frequency of 1000 MHz or more would be too wide. A row can’t scroll.

![A frequency shown whole, to 3 decimals, as its last two digits, and as a row with large and small digits, for 446.00625 and 1296.01234 MHz](images/image-35b8eb5a54974e97.png)

## VFO areas

A screen places up to three VFO areas, each with its own position, size and level of detail. Each area says which VFO it shows, and inside it `vfo` means that one.

| Bound to | What the area shows |
| --- | --- |
| `a`, `b`, `c` | Always that VFO, so it never moves |
| `active` | Whichever VFO is active |
| `inactive1`, `inactive2` | The other enabled VFOs, in A, B, C order |

The user can turn off VFOs they don’t want. An area with no VFO to show is blank, and its items are skipped until the VFO is turned on again.

The A, B, C order and the blank area are suggestions still to be agreed.

```
view slim(vfo) {
  text { x: 6;  font: line; color: GRAY; value: vfo.letter; }
  text { x: 34; font: line; color: rxfreq_col(vfo); value: vfo.rx_frequency; decimals: 4; }
}

screen focus {
  status;
  area main(active)      { y: 28;  width: 320; height: 140; large(vfo); }
  area second(inactive1) { y: 170; width: 320; height: 34;  slim(vfo); }
  area third(inactive2)  { y: 205; width: 320; height: 34;  slim(vfo); }
}
```

- A `screen` is the layout for one mode.
- A `view` is a reusable block, used like a function: `slim(vfo);`. Positions inside it count from the area it is in.
- Elements can also go straight into an area, with no view.

## Choosing what to show with if

An `if` picks between different elements depending on state. Here a VFO in channel or group mode shows the channel name large, and a VFO in frequency mode shows the frequency large:

```
view large(vfo) {
  if (vfo.mode != frequency) {
    text { x: 6; y: 27; width: 308; font: title; align: center; color: rxfreq_col(vfo);
           value: vfo.channel_name; scroll: on; }
    text { x: 160; y: 80; font: line; align: center;
           value: "Ch " + vfo.channel_number + "   " + vfo.rx_frequency; }
  } else {
    row {
      x: 4; y: 35; width: 312; align: center; narrow: on;
      text { font: freq; color: rxfreq_col(vfo); value: vfo.rx_frequency; decimals: 3; }
      text { font: tail; color: rxfreq_col(vfo); value: vfo.rx_frequency_part; from: 4; to: 5; }
    }
  }
}
```

An `if` can also go around whole areas. Testing how many VFOs are on lets the remaining ones fill the screen:

```
if (vfo_count == 1) {
  area main(active)     { y: 28;  width: 320; height: 212; full(vfo); }
} else if (vfo_count == 2) {
  area main(active)     { y: 28;  width: 320; height: 140; large(vfo); }
  area other(inactive1) { y: 172; width: 320; height: 66;  half(vfo); }
} else {
  ...
}
```

The prototype drew the pictures below, with made-up values. A and C are on channels and B is in frequency mode. The views are A active, B active, C turned off, and only B on.

![The focus screen: channel name large when A is active, frequency large when B is active, then two VFOs and one VFO filling the space](images/image-914c3c1cc92a70b3.png)

- Conditions can use `&&`, `||`, `!` and brackets, for example `vfo.mode == channel && vfo.state != scanning`.
- An `if` can go inside another `if`.

These fields are compared with words:

| Field | Words |
| --- | --- |
| `mode` | `frequency`, `channel`, `group` |
| `state` | `none`, `squelch_closed`, `squelch_open`, `scanning`, `scan_monitor`, `transmit` |
| `modulation` | `FM`, `AM`, `USB` |
| `bandwidth` | `wide`, `narrow` |
| `rx_tone`, `tx_tone`, `heard_tone` | `none` |
| `busy_lock`, `reversed`, `scramble` | `on`, `off`, or the name alone: `if (vfo.reversed)` |
| `pttid` | `none`, `bot`, `eot`, `both` |
| `pttid_type` | `DTMF`, `MDC1200` |

## Group mode

A VFO can be in frequency, channel or group mode. In group mode it works only with the channels that belong to its selected group.

```
icon { x: 30; y: 2; font: label; color: SKY; value: vfo.mode; }
if (vfo.mode == group) {
  text { x: 54; y: 2; width: 180; font: label; color: SKY; value: vfo.group_name; scroll: on; }
}
```

| Value | What it holds |
| --- | --- |
| `vfo.group_name` | The group’s name, up to 64 characters |
| `vfo.group_number` | The group’s number |
| `vfo.channel_name`, `vfo.channel_number` | The channel selected in that group |

![A in group mode with the group icon and name on the top line, the channel name large and the channel number beside the frequency, with two VFOs on and with one](images/image-b471429d6da637b9.png)

- `vfo.mode != frequency` covers channel and group mode together. An `if` that tests only for `channel` treats group mode like frequency mode.
- Outside group mode, the group values hold the last group that VFO used.

## User settings and the Layout menu

A layout can define its own settings. The radio lists them in a Layout menu, so someone can adjust a layout they downloaded without touching its code.

```
setting large_names { label: "Large names"; type: switch; default: on; }
setting meter       { label: "Signal meter"; type: choice; values: bar, number, none; default: bar; }
setting low_voltage { label: "Low voltage alert"; type: number;
                      min: 9.0; max: 13.0; step: 0.1; default: 11.8; }
setting main_col    { label: "Main colour"; type: color; default: AMBER; }
```

The rest of the layout uses them with `setting.` in front:

```
if (vfo.mode != frequency && setting.large_names) { ... }
if (setting.meter == bar) { ... }
text { value: vfo.letter; color: setting.main_col; }
```

Below, the same screen with its default settings, a mock-up of the Layout menu after some changes, and the screen after those changes. The menu was built from the compiled data. Its last six lines are the signal meter settings described in the next section.

![The focus screen with a large channel name and a solid signal meter, the Layout menu with the layout’s four settings and the six meter settings, and the screen with a large frequency, a segmented meter and a blue VFO letter](images/image-7001a1c78b63f819.png)

- **Four types:** on/off, a choice from a list, a number with limits, and a colour. Each has a name and a default.
- **Saved separately from the layout.** Each choice is stored under its setting’s name, so updating a layout doesn’t lose it. This takes about 4 bytes a setting.
- **Changes show at once.** A setting counts as a value, so only the items that use it are redrawn.
- **Radio settings are read-only.** A layout can show or test them, for example `radio.squelch`, but can’t change them. A shared layout can’t alter how a radio behaves.

## Signal meter and the settings in every layout

A `meter` is a bar made of segments, coloured as a gradient from its left edge to its right edge.

```
meter { x: 6; y: 6; width: 240; height: 14; value: vfo.signal_level; min: 0; max: 94; }
```

Its look comes from six settings that exist in every layout, so a layout doesn’t have to define them:

| Setting | What it sets | Default |
| --- | --- | --- |
| `segment_width` | Width of a segment, 1 to 40 pixels | 3 |
| `segment_gap` | Gap between segments, 0 to 20 pixels. 0 gives a solid bar | 0 |
| `meter_unlit` | Colour of the unlit part | Dark grey, `#20242C` |
| `meter_left` | Colour at the left edge | Green, `#00FF00` |
| `meter_middle` | Colour in the middle | Yellow, `#FFFF00` |
| `meter_right` | Colour at the right edge | Red, `#FF0000` |

A layout that wants another look sets its own defaults. Any it leaves out keep the ones above:

```
setting segment_width { default: 4; }
setting segment_gap   { default: 2; }
setting meter_left    { default: #0060FF; }
```

The prototype drew these four meters. The second and fourth are at S9 +20 dB, and the others at S9 +40 dB, which is full scale.

![Four signal meters: solid with the default settings, 4-pixel segments with a 2-pixel gap, 10-pixel segments with a 3-pixel gap, and one with its own colours from blue through cyan to white](images/image-bab0db5643d55510.png)

- **In the Layout menu.** A layout with a meter lists the six settings after its own, so the user can change them too. A layout that doesn’t use them doesn’t list or store them.
- **One colour for each segment.** The gradient belongs to the meter’s full width, so a segment keeps its colour whatever the signal is.
- **Only what changes is drawn.** A new signal level redraws just the segments between the old level and the new one.
- **Three signal values.** `signal_level` is for meters, `smeter` is for text such as `"S" + vfo.smeter`, and `dbm` is the strength in dBm. They are described under Signal strength below.
- **Using the values elsewhere.** They work like any setting, for example `color: setting.meter_left;`.
- `bar` is still there for a plain bar in one colour.

## Signal strength

A VFO’s signal strength comes as three values, all from the same reading:

| Value | What it holds | At S9, 30 MHz and above | At S9, below 30 MHz |
| --- | --- | --- | --- |
| `vfo.dbm` | Strength in whole dBm, a negative number | -93 | -73 |
| `vfo.signal_level` | dB above S0 | 54 | 54 |
| `vfo.smeter` | Whole S units, 0 to 9 | 9 | 9 |

```
text { x: 314; y: 60; align: right; font: small; value: vfo.dbm + " dBm";
       color: vfo.dbm < -110 ? GRAY : WHITE; }
```

- **S0** is -147 dBm from 30 MHz up and -127 dBm below it. Each S unit is 6 dB.
- **Use `signal_level` for meters.** It reads the same for the same S unit on every band, and `dbm` doesn’t.
- **Negative numbers** work in conditions and in number settings, so a layout can offer a setting such as “Weak signal below -110 dBm”.
- **In the radio,** the firmware will correct its signal reading for each band before working out these values.

## Tone Monitor

`vfo.heard_tone` is the CTCSS or DCS tone the Tone Monitor detects on the incoming signal. It is empty as text, and `none` in a condition, when no tone is heard or the Tone Monitor is off.

```
if (vfo.heard_tone != none) {
  text { x: 314; font: label; align: right; color: SKY; value: vfo.heard_tone; }
} else {
  text { x: 314; font: label; align: right; color: GRAY; value: vfo.rx_tone; }
}
```

- **In the main radio sample,** a tone being heard shows in blue at the top right of the VFO, in place of the VFO’s own receive tone in grey.
- **Written like the other tones:** `88.5` for CTCSS, `D023` for DCS and `D023I` for inverted DCS.

## Colours that follow radio state

Users define their own colour functions in the layout, so no state colours are fixed in the firmware. A function is a list of states with a colour for each, and any item can use it by name.

```
color SKY = #40A0FF;

color rxfreq_col(vfo) {
  squelch_open:   GREEN;
  squelch_closed: WHITE;
  scanning:       SKY;
  scan_monitor:   PURPLE;
  default:        GRAY;
}

text { color: rxfreq_col(vfo); value: vfo.rx_frequency; }
```

For a simple test, a colour can also be chosen on the spot:

```
color: voltage < setting.low_voltage ? RED : AMBER;
```

`voltage` is the supply voltage, normally 13.8 V. The sample layouts turn it red below 11.8 V. A healthy vehicle battery sits at about 12 to 12.8 V with the engine off, so parking doesn’t set off the alert.

- **States don’t conflict.** The firmware gives each VFO one state at a time, so squelch open and closed don’t apply while it is scanning. If two ever match, the first in the list is used.
- **Default covers any state not listed.** In the sample, a VFO that isn’t in use has no state, so it shows grey.
- **The function is told which VFO to look at.** One function then serves both VFOs, each with its own colour.
- **The item names its function** wherever a fixed colour could go: text, background, bar or box.

The prototype drew these states for the upper VFO: squelch closed, squelch open, scanning, and scan monitor, taken here to mean stopped on a signal. So far it supports colour functions on text, boxes and circles.

![Two-VFO screen with the upper frequency in white, green, blue and purple, and the unused VFO in grey](images/image-7413db9545ddb202.png)

Font width and height map onto the firmware’s text code as size = height and aspect = width ÷ height. Height covers the full letter range including tails, so capitals are about two thirds of it.

New states can be added at any time. Each gets a permanent number, so existing layouts keep working and their `default` colour covers a state they don’t know about.

## Redrawing only what a change affects

The layout itself shows what each item depends on: the values in its text or bar, the state its colour function checks, and which VFO its area is bound to. The user never has to list these.

1. The radio notes which values and states have changed since the last pass.
2. It rechecks which areas and `if` branches are shown, and clears whatever is no longer shown.
3. It visits only the items that are new or depend on something that changed.
4. An item redraws only the part that looks different, such as the last digits of a frequency.

Changing the active VFO is handled the same way: `active` and the `inactive` areas now point to other VFOs, so the values that differ count as changed.

The prototype was tested with 5,000 rounds of random changes on each of four layouts, covering states, modes, names, the active VFO, VFOs turned on or off, user settings, and boxes and circles with text on them. After every round, the picture matched a full redraw exactly.

## From text to screen

1. The user edits the text in a web page, with a live preview like the pictures above.
2. The page checks it and compiles it to compact data.
3. The page sends the data to the radio over the USB COM port.
4. The radio picks the screen for its current mode and draws it.
5. While running, the radio compares each item with what it last drew, and redraws only what changed.

Compiling off the radio keeps the firmware small and catches mistakes before they reach the radio. The original text can be stored beside the data, so a layout can be read back and edited. The firmware needs built-in layouts for any screen that is missing or damaged.

Mistakes are reported with the line number, for example:

- `line 14: "vfo.mode" cannot be "chanel"`
- `line 14: use "==" to compare`
- `line 22: expected ";" after "5"`
- `line 30: the text reaches 31 pixels below its area`

## Size and speed

The two sample screens are 5,968 bytes of text and 2,737 bytes compiled, with their settings. The one with separate one, two and three VFO versions is 1,646 bytes. Ten screens that detailed would need about 16 KB, or four 4 KB flash sectors.

The storage map sets aside room in the external SPI flash for 8 layouts of 16 KB each, plus a separate 8 KB block for each layout’s saved settings. The code to load and save them isn’t written yet.

Redraw times below are estimates from pixel counts, not measured on the radio.

| Change on the focus screen | Items redrawn | Estimated time (ms) |
| --- | --- | --- |
| Nothing changed | 0 | 0 |
| Supply voltage reading | 1 | 0.4 |
| Tuning one 12.5 kHz step, large frequency | 1 | 5 |
| Scanning starts, name changes colour | 1 | 6 |
| Squelch opens or closes | 3 | 7 |
| Active VFO changes from A to B | 6 | 29 |
| Frequency mode to channel, one VFO on | 3 | 36 |
| Three VFOs to two | 10 | 38 |
| Draw the whole screen | 18 | 63 |

The squelch check already runs while text is drawn. Large filled areas would need splitting so that it runs there too.

Rules that keep this simple:

- Text and bars must not overlap each other. The compiler can check this.
- Text takes its background colour from the filled shape beneath it.
- The language only describes what is shown. It has no loops or calculations.

## Open questions

- Which modes need their own screen?
- Should menus use the same language, or only take their colours and fonts from it?
- Which other items are needed: spectrum, lists?
- Should a number setting also be able to change sizes and positions, such as the height of the frequency?
