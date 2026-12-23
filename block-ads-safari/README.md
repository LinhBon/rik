# Block Ads for Safari

A Vietnamese-language Safari Web Extension for iOS and macOS. It hides banners and
overlays, filters some unwanted redirects, and lets you press and hold to select
a page element. Use the Safari toolbar popup for quick changes. The companion
app edits shared rules for selectors, text and links.

## Try a development build

1. Open `Block Ads.xcodeproj` on a Mac in Xcode. The source project uses the
   Xcode 27 project format and targets iOS 16.4+ and macOS 13+.
2. Replace `com.example.BlockAds` across this project with an identifier you
   control. Keep the `.Extension` suffix and the `group.` prefix in their
   respective locations. This affects the project, Swift code, entitlements
   and the extension's `background.js`.
3. Select your development team for the app and extension targets. Enable
   the same registered App Group for both on your target platform. Check
   the signing settings and entitlements in Xcode.
4. Run the **Block Ads (iOS)** or **Block Ads (macOS)** app scheme. Enable
   Block Ads in Safari's extension settings and grant access to one test site
   first. A site permission is separate from the app's on/off switch.
5. On a test page you control, give a disposable element the class
   `example-banner`. In the companion app, select **Phần tử**, add
   `.example-banner`, then reload the page. Check that the banner disappears
   while the article is still visible. Remove the rule and reload to restore it.

## Permissions and privacy

- HTTP and HTTPS site access lets the content scripts inspect and change pages
  you authorize. The popup uses `activeTab` to display the current host.
  Grant only the sites you want filtered.
- The extension uses local storage for settings, global rules, site rules
  and learned selectors. Native messaging synchronizes settings and global
  rules with the companion app through its App Group.
- Some active rules are reflected in page styles and DOM attributes so that
  the page-world script can apply them. Treat rules as visible to websites.
  Never enter passwords, private URLs, personal details or credentials.
- Filtering is heuristic. A rule can hide legitimate content, interfere with
  navigation or mute media. Disable the extension for affected sites and reload.

## Public source edition

This checkout contains the Swift host and handler, the Xcode project and the
extension source. The settings HTML has been rebuilt around the original
JavaScript and CSS. The export omits signing identities, store artwork,
setup screenshots and private support links. Supply your own icons before
distribution. The page shield uses the manifest's declarative MAIN-world
script, with no inline or blob-based script fallback. On Safari versions
without that capability, some filtering may be unavailable.

## Offline checks

From this directory with Python 3.9+ and Node.js 18+, run

```sh
python3 check.py
node --test smoke.test.mjs
```

The first command validates the manifest, JavaScript syntax, property lists,
storyboards, local links and project references. The second exercises the
settings bridge and popup with simulated platform APIs. Building, signing,
native messaging and actual Safari behavior still require testing on Apple
hardware or a suitable simulator.

[Apple's Safari web extension guide](https://developer.apple.com/videos/play/wwdc2026/216/)
covers packaging and native messaging.
