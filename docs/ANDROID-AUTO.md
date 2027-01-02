# Bushline in the car (Android Auto)

Android Auto shows Bushline's map, the next turn, search, My Places and trails near you on the car's screen. Android 8 or later, and one Bushline for every phone.

## Getting it to show up
Android Auto only shows apps like this one when the phone has noted Google Play as the place they came from. Its "Unknown sources" switch doesn't cover them. Bushline isn't on Google Play, so it has to be installed with a tool that has Android write that note, such as [KingInstaller](https://github.com/fcaronte/KingInstaller):

1. Open Bushline on the phone once and read the safety note.
2. Download `Bushline.apk` from the [latest release](https://github.com/racial1/bushline/releases/latest).
3. Open it in KingInstaller and install it with the classic method. It goes over the Bushline you have, and everything you saved stays.
4. In Android Auto's settings on the phone, tap **Customize launcher** and switch Bushline on. If it isn't listed, restart the phone and look again.

To see what the phone noted, use KingInstaller's checker. **Installed by** should be Google Play (`com.android.vending`) and **Requested by** Google's own installer (`com.google.android.packageinstaller`) or Google Play. Phones with a maker's own installer, such as those sold in China, may write another name there. Then Android Auto can hide the app even though it installed and opens. The name that the installer's screen shows after "From" is only the app that opened it, and doesn't tell.

If the classic method doesn't help, try the tool's Shizuku method. No method works on every phone, and Google can change its check at any time.

## Updates
Every install replaces the note. Bushline looks at it before it updates itself (`Mark.java`):

- Installed with the classic method: the update asks Android's installer for the same note, so Bushline stays in the car.
- Installed with another method: the app can't repeat it. The update screen says so, and offers the file to install with the same tool as last time.
- Never installed that way: updates work as before.

## How it is made
- `Car.java` answers Android Auto through Google's [Car App Library](https://developer.android.com/training/cars/apps/navigation). An app may only fill in ready-made buttons, lists and turn cards. Only the map behind them is its own.
- The map is the app's own page on a display that the car shows, opened as `index.html?car`. `dash.js` hides everything but the map and tells `Car.java` what to put in the car's parts. It does nothing on the phone and the website.
- The car reads what is saved on the phone. The only thing it can write is the route being followed (`set/nav`), which both screens share. While the car is connected it does the talking and finds new ways.
- `createHostValidator` lets only Google's own programs in.
- The library has no Gradle here. `build.sh` fetches it (`libs.txt`), R8 leaves out what isn't used (`proguard.txt`), and the parts of its manifest that are needed are copied into `AndroidManifest.xml`. When a library is updated, compare its manifest again.
- Test: `test/dash.js` for the page. The Java side needs a phone or an emulator with something that plays the part of Android Auto.
