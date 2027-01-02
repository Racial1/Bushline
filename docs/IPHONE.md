# Bushline on an iPhone

The iPhone app has the same screens as the Android one and works with no signal. It is not in the App Store. It comes from this page, and a free tool on your computer puts it on the phone. You need:

- an iPhone or iPad with iOS 16.4 or later
- a Windows PC or a Mac, and a cable for the first time
- a free Apple ID. No paid developer account is needed

**Worth knowing first:** Apple lets a free Apple ID install apps for **7 days at a time**, and keep three apps installed this way on a phone. After 7 days Bushline doesn't open until it is refreshed. Your places, tracks and maps stay on the phone, as long as you don't delete the app. AltStore refreshes it by itself when the phone is on the same Wi-Fi as the computer, with AltServer running there. **Refresh it right before a trip**, and take another map for a trip longer than that.

## With AltStore (updates show up on the phone)
1. On the computer, install [AltServer](https://altstore.io) and follow its guide for [Windows](https://faq.altstore.io/altstore-classic/how-to-install-altstore-windows) or [Mac](https://faq.altstore.io/altstore-classic/how-to-install-altstore-macos). It puts AltStore on your phone. Choose **AltStore Classic** if it asks.
2. If the phone is on iOS 16 or later, turn on **Settings > Privacy & Security > Developer Mode**. The phone restarts.
3. In AltStore, open **Sources**, tap **+**, and paste this address:
   `https://github.com/Racial1/Bushline/releases/download/iphone/altstore.json`
4. Open Bushline there and install it.

New versions appear in AltStore under **My Apps**. Tap **Update** there.

## With Sideloadly (one file, by cable)
1. Install [Sideloadly](https://sideloadly.io) on the computer.
2. Download [Bushline.ipa](https://github.com/Racial1/Bushline/releases/latest/download/Bushline.ipa).
3. Connect the phone, drag the file into Sideloadly, enter your Apple ID and press **Start**.
4. On the phone, open **Settings > General > VPN & Device Management**, tap your Apple ID and trust it. Turn on **Settings > Privacy & Security > Developer Mode** too.

To update, do the same with the newer file. Don't delete Bushline first: that deletes your places and maps too. Use the same Apple ID each time, or the phone treats it as another app.

Both tools ask for your Apple ID, because Apple signs the app for you with it. Bushline never sees it. You can make a second Apple ID for this only.

## What is different from Android
- **Downloads** go on only while Bushline is open. If you leave, they carry on when you come back.
- **Recording** goes on with the screen off and in other apps. Closing Bushline in the app switcher stops it until you open Bushline again.
- **Automatic backup** happens when you open Bushline and a backup is due. Choose a folder in iCloud Drive or under On My iPhone. A backup made on Android loads on an iPhone, and the other way round.
- **Updates** come through AltStore or the file above, because iOS lets no app install another.
- There is no Back button. Swipe in from the left edge instead.
- Recording shows the blue location sign at the top of the screen instead of a notification with the distance.
- Map links open when they start with `geo:`. Links to Google Maps and the like have to be pasted into Search.

If you would rather not install anything, the [website](https://racial1.github.io/Bushline/) opens in Safari.
