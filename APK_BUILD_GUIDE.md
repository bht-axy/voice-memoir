# 安卓 APK 构建指南

本项目已配置 [Capacitor](https://capacitorjs.com/) 安卓工程（v7），所有构建依赖和配置已验证通过。

> **重要**：所有命令都必须在项目根目录 `E:\voice-memoir` 下执行。

## 环境要求

- [Node.js](https://nodejs.org/) LTS 版本（推荐 22.x）
- [Android Studio](https://developer.android.com/studio)（最新稳定版）
- Android SDK（安装 Android Studio 时自动附带，需包含 android-35 和 build-tools 34+）
- **JDK 21**（Capacitor 7 需要 JDK 21 编译，Android Studio 2024+ 自带）

## 构建步骤

### 1. 进入项目目录并安装依赖

打开 PowerShell 或命令提示符，先进入项目目录，再安装依赖：

```powershell
cd "E:\voice-memoir"
npm install
```

> 如果路径中有空格或中文，请务必加上双引号，如 `cd "E:\voice-memoir"`。

### 2. 添加安卓平台（首次执行）

`npm install` 完成后，执行：

```powershell
npx cap add android
```

这会在项目里生成 `android/` 目录。

### 3. 同步 Web 资源到安卓工程

前端代码有更新时都需要执行：

```powershell
node build.js
```

> `build.js` 会自动把 `index.html`、`app.js`、`styles.css` 等文件复制到 `www/` 目录，并调用 `npx cap sync android` 同步到安卓工程。
>
> 也可以手动执行：
> ```powershell
> npx cap sync android
> ```

### 4. 打开 Android Studio

```powershell
npx cap open android
```

Android Studio 会自动加载 `android/` 目录。

### 5. 生成 APK

在 Android Studio 中：

1. 等待 Gradle 同步完成。
2. 点击菜单 **Build → Build Bundle(s) / APK(s) → Build APK(s)**。
3. 构建完成后，右下角会提示 APK 路径，通常在：
   `android/app/build/outputs/apk/debug/app-debug.apk`

### 6. 发布签名 APK（可选）

如需发布到应用商店，需要生成签名密钥并创建 release 版本：

```powershell
keytool -genkey -v -keystore my-release-key.jks -keyalg RSA -keysize 2048 -validity 10000 -alias my-alias
```

然后在 Android Studio 中选择 **Build → Generate Signed App Bundle or APK**，选择刚才生成的密钥库即可。

## 常见问题

### 1. 找不到 `package.json`

错误信息：

```
npm error code ENOENT
npm error path C:\Users\BHT-AXY\package.json
```

原因：你没有进入项目目录。请先执行：

```powershell
cd "E:\voice-memoir"
```

### 2. `npx cap` 无法运行

错误信息：

```
npm error could not determine executable to run
```

原因：同样是没有进入项目目录，或 `npm install` 尚未执行。请先完成步骤 1。

### 3. `"." is not a valid value for webDir`

Capacitor 的 `webDir` 不能是项目根目录 `.`，必须是一个子目录。本项目已配置为 `www/`，并已提供 `build.js` 自动复制资源到 `www/` 目录。运行 `node build.js` 即可解决。

### 4. `Unable to launch Android Studio`

错误信息：

```
Unable to launch Android Studio. Is it installed?
```

原因：你还没有安装 Android Studio，或者环境变量没有配置。请先安装 Android Studio，并确保安装过程中勾选了 Android SDK。安装完成后重新打开终端即可。

### 5. Gradle 下载太慢或超时

如果 Android Studio 在同步 Gradle 时下载 `gradle-8.11.1-all.zip` 很慢或超时，可以手动下载后使用本地版本：

1. 从浏览器下载 `gradle-8.11.1-all.zip`。
2. 将下载好的 zip 文件复制到项目目录：
   ```
   E:\voice-memoir\gradle\gradle-8.11.1-all.zip
   ```
3. 我已经把 `android/gradle/wrapper/gradle-wrapper.properties` 中的下载地址改为了本地路径，复制完 zip 后直接重新同步即可。

> 如果你把 zip 放在其他位置，请编辑 `android/gradle/wrapper/gradle-wrapper.properties`，把 `distributionUrl` 改成你实际的路径，例如：
> ```properties
> distributionUrl=file\:///C\:/Users/BHT-AXY/Downloads/gradle-8.11.1-all.zip
> ```
> 注意：文件路径中要用正斜杠 `/`，Windows 盘符后的冒号要保留，并且需要两个反斜杠 `\:` 来转义。

### 6. Android Studio 找不到 SDK

首次打开时按提示安装 Android SDK，或到 **Settings → Appearance & Behavior → System Settings → Android SDK** 中安装。

## 注意事项

- 首次构建可能需要下载 Gradle 和 Android SDK 组件，请保持网络畅通。
- 录音和语音识别功能需要安卓设备授权麦克风权限，Capacitor 会自动在 `AndroidManifest.xml` 中声明 `RECORD_AUDIO` 权限。
- 如需修改应用名称、图标或包名，请编辑 `capacitor.config.json` 和 `android/app/src/main/res/` 下的资源文件。
- 修改前端代码后，记得运行 `node build.js` 重新同步到安卓工程。

## 目录说明

- `capacitor.config.json`：Capacitor 配置文件
- `android/`：生成的原生安卓工程目录
- `www/`：打包用的 Web 资源目录
- `build.js`：自动复制资源并同步安卓工程的脚本
- `package.json`：项目依赖与脚本
- `index.html` / `app.js` / `styles.css`：应用前端代码
