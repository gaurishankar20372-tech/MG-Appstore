import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const rootDir = process.cwd();
const androidDir = path.join(rootDir, "android");
const appDir = path.join(androidDir, "app");
const resDir = path.join(appDir, "src", "main", "res");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function configureCapacitorServer() {
  const configPath = path.join(rootDir, "capacitor.config.json");
  if (!fs.existsSync(configPath)) return;

  const config = readJson(configPath);
  const rawServerUrl = (process.env.CAPACITOR_SERVER_URL || "").trim();

  if (rawServerUrl && /^https:\/\/[a-zA-Z0-9.-]+/i.test(rawServerUrl)) {
    let parsedHost = "";
    try {
      parsedHost = new URL(rawServerUrl).hostname;
    } catch {
      parsedHost = "";
    }
    config.server = {
      ...(config.server || {}),
      androidScheme: "https",
      url: rawServerUrl.replace(/\/+$/, ""),
      allowNavigation: [
        ...(parsedHost ? [parsedHost] : []),
        "*.firebaseapp.com",
        "*.googleapis.com",
        "accounts.google.com",
      ],
    };
    console.log(`Configured live server URL for APK: ${config.server.url}`);
  } else {
    config.server = {
      androidScheme: "https",
    };
    console.log("Configured bundled offline web assets (dist/) for APK.");
  }

  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf-8");
}

function patchBuildGradle() {
  const gradlePath = path.join(appDir, "build.gradle");
  if (!fs.existsSync(gradlePath)) return;

  const pkg = readJson(path.join(rootDir, "package.json"));
  const versionName = String(pkg.version || "1.0.0").replace(/[^0-9A-Za-z.-]/g, "");
  const parsedRun = Number.parseInt(process.env.GITHUB_RUN_NUMBER || "1", 10);
  const versionCode = Number.isFinite(parsedRun) && parsedRun > 0 ? parsedRun : 1;

  let gradle = fs.readFileSync(gradlePath, "utf-8");
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);

  const keystorePath = (process.env.SIGNING_KEYSTORE_PATH || "").trim();
  const keystorePass = process.env.ANDROID_KEYSTORE_PASSWORD || "";
  const keyAlias = process.env.ANDROID_KEY_ALIAS || "";
  const keyPass = process.env.ANDROID_KEY_PASSWORD || "";

  if (
    keystorePath &&
    fs.existsSync(keystorePath) &&
    keystorePass &&
    keyAlias &&
    keyPass &&
    !gradle.includes("signingConfigs")
  ) {
    const signingBlock = `
    signingConfigs {
        release {
            storeFile file("${keystorePath.replace(/\\/g, "/")}")
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
    buildTypes {`;
    gradle = gradle.replace(/\n\s*buildTypes\s*\{/, `\n${signingBlock}`);
    gradle = gradle.replace(
      /(buildTypes\s*\{\s*release\s*\{)/,
      `$1\n            signingConfig signingConfigs.release`
    );
    console.log("Configured release APK signing in android/app/build.gradle.");
  }

  fs.writeFileSync(gradlePath, gradle, "utf-8");
}

function patchAndroidManifest() {
  const manifestPath = path.join(appDir, "src", "main", "AndroidManifest.xml");
  if (!fs.existsSync(manifestPath)) return;

  let manifest = fs.readFileSync(manifestPath, "utf-8");
  const requiredPermissions = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
  ];

  for (const perm of requiredPermissions) {
    const nameMatch = /android:name="([^"]+)"/.exec(perm);
    if (nameMatch && !manifest.includes(nameMatch[1])) {
      manifest = manifest.replace("</manifest>", `    ${perm}\n</manifest>`);
    }
  }

  fs.writeFileSync(manifestPath, manifest, "utf-8");
}

function writeMainActivity() {
  const javaDir = path.join(
    appDir,
    "src",
    "main",
    "java",
    "com",
    "mgshankartech",
    "appstore"
  );
  if (!fs.existsSync(javaDir)) {
    fs.mkdirSync(javaDir, { recursive: true });
  }

  const mainActivityJava = `package com.mgshankartech.appstore;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.webkit.WebView;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.getSettings().setJavaScriptCanOpenWindowsAutomatically(true);
            webView.setDownloadListener(new DownloadListener() {
                @Override
                public void onDownloadStart(
                    String url,
                    String userAgent,
                    String contentDisposition,
                    String mimeType,
                    long contentLength
                ) {
                    if (url == null || url.isEmpty()) {
                        return;
                    }
                    if (!url.startsWith("http://") && !url.startsWith("https://")) {
                        try {
                            Intent viewIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                            startActivity(viewIntent);
                        } catch (Exception ignored) {
                        }
                        return;
                    }
                    try {
                        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                        request.setMimeType(mimeType);
                        String cookies = CookieManager.getInstance().getCookie(url);
                        if (cookies != null && !cookies.isEmpty()) {
                            request.addRequestHeader("cookie", cookies);
                        }
                        request.addRequestHeader("User-Agent", userAgent);
                        request.setDescription("Downloading file from MG AppStore...");
                        String filename = URLUtil.guessFileName(url, contentDisposition, mimeType);
                        request.setTitle(filename);
                        request.setNotificationVisibility(
                            DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                        );
                        request.setDestinationInExternalPublicDir(
                            Environment.DIRECTORY_DOWNLOADS,
                            filename
                        );
                        DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                        if (dm != null) {
                            dm.enqueue(request);
                            Toast.makeText(
                                getApplicationContext(),
                                "Downloading " + filename + "...",
                                Toast.LENGTH_LONG
                            ).show();
                        }
                    } catch (Exception err) {
                        try {
                            Intent fallback = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                            startActivity(fallback);
                        } catch (Exception ignored) {
                        }
                    }
                }
            });
        }
    }
}
`;

  fs.writeFileSync(path.join(javaDir, "MainActivity.java"), mainActivityJava, "utf-8");
  console.log("Configured MainActivity.java with Android DownloadManager support.");
}

function generateLauncherIcons() {
  const sourceIcon = path.join(rootDir, "public", "pwa-512x512.png");
  const fallbackIcon = path.join(rootDir, "public", "pwa-192x192.png");
  const inputIcon = fs.existsSync(sourceIcon) ? sourceIcon : fallbackIcon;
  if (!fs.existsSync(inputIcon) || !fs.existsSync(resDir)) return;

  const densities = [
    { folder: "mipmap-mdpi", size: 48 },
    { folder: "mipmap-hdpi", size: 72 },
    { folder: "mipmap-xhdpi", size: 96 },
    { folder: "mipmap-xxhdpi", size: 144 },
    { folder: "mipmap-xxxhdpi", size: 192 },
  ];

  let hasImageMagick = false;
  try {
    execFileSync("convert", ["-version"], { stdio: "ignore" });
    hasImageMagick = true;
  } catch {
    hasImageMagick = false;
  }

  for (const { folder, size } of densities) {
    const dir = path.join(resDir, folder);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const targets = [
      path.join(dir, "ic_launcher.png"),
      path.join(dir, "ic_launcher_round.png"),
      path.join(dir, "ic_launcher_foreground.png"),
    ];
    for (const target of targets) {
      if (hasImageMagick) {
        execFileSync("convert", [inputIcon, "-resize", `${size}x${size}`, target], {
          stdio: "ignore",
        });
      } else {
        fs.copyFileSync(inputIcon, target);
      }
    }
  }
  console.log(
    `Generated Android launcher icons (${hasImageMagick ? "resized via ImageMagick" : "copied"}).`
  );
}

const phase = process.argv[2] || "all";

if (phase === "pre-add") {
  configureCapacitorServer();
} else if (phase === "post-add") {
  if (!fs.existsSync(androidDir)) {
    throw new Error("android/ directory not found. Run 'npx cap add android' first.");
  }
  patchBuildGradle();
  patchAndroidManifest();
  writeMainActivity();
  generateLauncherIcons();
} else {
  configureCapacitorServer();
  if (fs.existsSync(androidDir)) {
    patchBuildGradle();
    patchAndroidManifest();
    writeMainActivity();
    generateLauncherIcons();
  }
}
