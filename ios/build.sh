#!/bin/sh
# Builds the iPhone app on a Mac with Xcode: sh ios/build.sh phone|sim. BUSHLINE_REPO is the GitHub repo that hosts the trail regions.
# phone makes Bushline.ipa. It carries no Apple signature: AltStore or Sideloadly signs it for the person who installs it. sim makes out/ios-sim/Bushline.app for the simulator, with the test hooks in.
set -e; cd "$(dirname "$0")/.."; K=${1:-phone}; O=out/ios-$K; B=$O/Bushline.app; rm -rf $O; mkdir -p $O
python3 ios/build.py $B --repo "${BUSHLINE_REPO:-}"
if [ $K = sim ]; then SDK=iphonesimulator; T=$(uname -m)-apple-ios16.4-simulator; X="-D TEST -Onone"; P=iPhoneSimulator; else SDK=iphoneos; T=arm64-apple-ios16.4; X=-O; P=iPhoneOS; fi
xcrun -sdk $SDK swiftc $X -whole-module-optimization -swift-version 5 -parse-as-library -target $T -module-name Bushline -import-objc-header ios/app/C.h ios/app/*.swift -lz -lsqlite3 -o $B/Bushline
# What Xcode would have added.
V=$(xcrun -sdk $SDK --show-sdk-version)
plutil -insert CFBundleSupportedPlatforms -json "[\"$P\"]" $B/Info.plist; plutil -insert DTPlatformName -string $SDK $B/Info.plist; plutil -insert DTPlatformVersion -string "$V" $B/Info.plist; plutil -insert DTSDKName -string "$SDK$V" $B/Info.plist
plutil -convert binary1 $B/Info.plist; printf 'APPL????' > $B/PkgInfo; [ $K = sim ] || strip -x $B/Bushline
codesign --force --sign - $B
[ $K = sim ] || { mkdir $O/Payload; cp -R $B $O/Payload/; rm -f Bushline.ipa; (cd $O && zip -qry ../../Bushline.ipa Payload); ls -l Bushline.ipa; }
