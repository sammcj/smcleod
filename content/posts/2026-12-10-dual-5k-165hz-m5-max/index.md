---
title: 'Dual 5K 165Hz Monitors on an M5 Max MacBook Pro'
date: 2026-12-10T01:00:00+11:00
tags: ['apple', 'monitor', 'hardware', '5k', 'macos']
author: 'Sam McLeod'
draft: false
description: "Apple's M5 Max specs are wrong"
searchHidden: false
---

It took me a some time to pick monitors to replace my LG UltraFine 4K, I ended up going with two **LG UltraGear GM9**s, which are 5K at 165Hz.

And as it turns out - despite what Apple's documentation may have you thinking, macOS drives both at native 5120x2880 and 165Hz with no issues, along side the built-in 2k~ 120Hz display.

My criteria for choosing new monitors were:

- At least full 5K (5120x2880)
- At most 27" (even 2x 27" is slightly too wide - I would have taken 5K 24" if they existed!)
- Run at 120Hz or higher
- Not be ultra-wide
- Suitable for text / coding
- Both work at the same time on my M5 Max MacBook Pro

## Apple's specs

Apple's [display support page](https://support.apple.com/en-us/149458) for the M5 Max lists two external displays at up to 5K 120Hz (or 8K 60Hz, or 4K 240Hz). Their specs suggest 5K is limited to 120Hz, so a lot of people assume it won't work - but it does.

These are _*wrong*_:

> Two displays
>
> On both displays:
>   Up to 8K (7680 x 4320) at 60Hz over Thunderbolt or HDMI
>   or up to 5K (5120 x 2880) at 120Hz over Thunderbolt or HDMI
>   or up to 4K (3840 x 2160) at 240Hz over Thunderbolt or HDMI
>
> Three displays
>
> On two displays:
>   Up to 6K (6144 x 3456) at 60Hz over Thunderbolt or HDMI
>   or up to 4K (3840 x 2160) at 144Hz over Thunderbolt or HDMI
>
> On the third display:
>   Up to 8K (7680 x 4320) at 60Hz over Thunderbolt or HDMI
>   or up to 5K (5120 x 2880) at 120Hz over Thunderbolt or HDMI
>   or up to 4K (3840 x 2160) at 240Hz over Thunderbolt or HDMI

## Sweet, sweet pixels

![System Information > Displays](lg-gm9-5k-165hz-sysinfo.jpg)

![System Settings > Displays](lg-gm9-5k-165hz-settings.jpg)

This prints each display's native resolution, current refresh rate, the "looks like" (scaled) resolution and the resolution macOS renders at:

```shell
swift - <<'EOF'
import CoreGraphics
var n: UInt32 = 0; CGGetActiveDisplayList(0, nil, &n)
var ids = [CGDirectDisplayID](repeating: 0, count: Int(n)); CGGetActiveDisplayList(n, &ids, &n)
let opts = [kCGDisplayShowDuplicateLowResolutionModes: true] as CFDictionary
for id in ids {
  let cur = CGDisplayCopyDisplayMode(id)!
  let modes = CGDisplayCopyAllDisplayModes(id, opts) as! [CGDisplayMode]
  let native = modes.first { $0.ioFlags & 0x02000000 != 0 } ?? modes.max { $0.pixelWidth < $1.pixelWidth }!
  print("Display \(id): native \(native.pixelWidth)x\(native.pixelHeight) @ \(Int(cur.refreshRate))Hz (looks like \(cur.width)x\(cur.height), rendered \(cur.pixelWidth)x\(cur.pixelHeight))")
}
EOF
```

Output:

```plain
Display 2: native 5120x2880 @ 165Hz (looks like 3360x1890, rendered 6720x3780)
Display 1: native 3456x2234 @ 120Hz (looks like 2056x1329, rendered 4112x2658)
Display 5: native 5120x2880 @ 165Hz (looks like 3360x1890, rendered 6720x3780)
```

Displays 2 and 5 are the GM9s. Display 1 is the MacBook Pro's built-in panel.

Them monitors are connected via HDMI (2.1), and USB-C to DisplayPort (2.1).

Shout out to a neat little tool I found called "[nubless](https://github.com/winb1g/nubless-monitor-control)" (which saved me building one!) for controlling the GM9s from macOS:

![nubless](nubless.jpg)

## Would I recommend these monitors for desktop / coding?

Absolutely! You do have to make some tweaks to the default settings.

- Turning off dynamic settings: "Game Mode", "AI Colour", "AI Upscaling", "AI Scene Optimisation" and "Local Dimming" - these are all junk and result in inconsistent image quality.
- Setting the R/G/B to 50/50/47 (the monitors are _far_ too blue / cool by default).
- Reducing sharpness to 45.
- Reducing the default brightness slightly.
- Add a custom colour profile in macOS to further reduce the white point down to around 6300K.

Set those settings once, and you've got a wonderful monitor which crisp, clear text and excellent colours.
