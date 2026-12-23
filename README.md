# nicFW web flasher for the Radtel RM-08

Try it here: [Run in browser](https://nicsure.github.io/RM-08_Web_Firmware_Flasher/)

A web page that installs firmware on the Radtel RM-08 over USB. It is designed for Windows, macOS, Linux and ChromeOS in a Chromium-based browser, with no software to install.

The page uses [WebHID](https://developer.mozilla.org/en-US/docs/Web/API/WebHID_API) to talk to the bootloader that comes with the radio. Your firmware file is never uploaded anywhere.

> [!WARNING]
> This is new and has not yet been confirmed on a real radio. So far it has been tested against the radio's bootloader code in an emulator. Use it at your own risk.

## What you need

- A Radtel RM-08 and a USB cable that carries data
- Chrome, Edge, Opera or another Chromium-based browser on a computer (Firefox and Safari don't support WebHID)
- A firmware file in `.binX` format

## Flash your radio

1. Open `index.html` in your browser.
2. Choose your `.binX` file. The page checks it before you can continue.
3. Switch the radio off and plug in the USB cable.
4. Hold **EXIT** and **BAND** together, then switch the radio on. The screen stays black, which is normal.
5. Click **Flash radio**. If the browser asks for a device, pick **KD32 Custm HID**.
6. Leave the cable in and the radio on until the page says it's done.

## If something goes wrong

**The update stopped part way.** Switch the radio off, put it back in update mode and flash again. The page never writes to the bootloader, so you can retry.

**The page says the radio isn't in update mode.** The radio's normal firmware uses the same USB name as its bootloader. Switch it off and repeat step 4.

**The radio isn't in the list.** Check that the screen is black, and try another USB cable.

**Linux can't open the device.** Save this line as `/etc/udev/rules.d/70-rm08.rules`:

```
KERNEL=="hidraw*", ATTRS{idVendor}=="2e3c", ATTRS{idProduct}=="5745", MODE="0660", TAG+="uaccess"
```

Then run `sudo udevadm control --reload`, unplug the radio and plug it back in.

If you report a problem, include the message you saw and the text under **Log** on the page.

## What the page checks

It won't send a file that:

- is missing the model tag the bootloader looks for
- has a start address that doesn't fit the RM-08
- isn't a whole number of 56-byte blocks
- looks like a plain `.bin` instead of a `.binX`
- is larger than 507,864 bytes, because the bootloader would then erase the radio's icons

These checks catch mistakes. They don't prove who made a file, so only flash firmware from a source you trust.

## Host it yourself

Everything is in `index.html`, with no build step and no dependencies. You can open it straight from disk. To put it online, serve it over `https://`, because browsers don't allow WebHID on plain `http://` pages. GitHub Pages works.

## Protocol notes

The bootloader appears as USB HID device `2E3C:5745`. Messages in both directions are 64 bytes, starting with report ID `F0`.

| Bytes | Meaning |
| --- | --- |
| 1 | Report ID, `F0` |
| 1 | Length, counted from the command to the end of the CRC |
| 1 | Command |
| 2 | Argument, high byte first |
| 0 to 56 | Data |
| 2 | CRC-16 (polynomial `1021`, initial value 0) of command, argument and data, high byte first |
| Rest | Padding, sent as `FF` |

| Command | Purpose | Argument | Data |
| --- | --- | --- | --- |
| `01` | Start | 0 | `BOOTLOADER` in ASCII |
| `04` | Set the number of blocks | 0 | Block count, 2 bytes, high byte first |
| `03` | Write a block | Block number, from 0 | 56 bytes |
| `45` | Finish and restart | 0 | None |

The radio answers each message with the same command and a status in the argument:

| Status | Meaning |
| --- | --- |
| `06` | OK |
| `E1` | Damaged message |
| `E2` | Block out of order or past the end of flash |
| `E3` | Flash write failed |
| `E5` | Unknown or unexpected command |

## Credits

The [Sarsat_RM-08](https://github.com/f4dvk/Sarsat_RM-08) project documented this bootloader's protocol and published a Python flasher for it. This page is a separate implementation.

This project is not affiliated with or endorsed by Radtel.

## Licence

Copyright (C) 2026 Marcus Dudley. Licensed under the [GNU General Public License v3.0](LICENSE.md). It comes with no warranty.
