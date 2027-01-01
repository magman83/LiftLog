set -x; mkdir -p out; ls -d /Applications/Xcode*; X=$(ls -d /Applications/Xcode_26*.app | sort -V | tail -1); [ -n "$X" ] && sudo xcode-select -s "$X"; xcodebuild -version; xcrun simctl list runtimes | grep iOS
D=$(xcrun simctl list devices available -j | python3 -c "
import json,sys;d=json.load(sys.stdin)['devices'];c=[(k,x) for k in sorted(d) if 'iOS-26' in k for x in d[k] if x['name'] in('iPhone 17','iPhone 17 Pro')];print(c[-1][1]['udid'])")
xcrun simctl boot $D; xcrun simctl bootstatus $D -b | tail -1; xcrun simctl ui $D appearance dark
python3 -m http.server 8123 >/dev/null 2>&1 &
XC=$(dirname $(dirname $(xcode-select -p))); S="$XC/Contents/Developer/Applications/Simulator.app"; ls -ld "$XC" "$S"; LS=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister; $LS -f -R "$XC"; $LS -f "$(realpath "$S")"; open "$(realpath "$S")"; sleep 30; $LS -dump | grep -a "Simulator.app\|devices:" | head; osascript -e 'id of app "Simulator"'; pgrep -lf Simulator.app | head -3; pip3 install --break-system-packages pillow >/dev/null 2>&1; sudo safaridriver --enable; safaridriver -p 4455 >out/driver.txt 2>&1 &
sleep 4; UDID=$D python3 simtest.py 2>&1 | tee out/log.txt
