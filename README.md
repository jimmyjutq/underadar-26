<img src="build/icon.png" width="128" alt="Underadar 26 icon">

# Underadar 26

Interactive metro maps of Shanghai (in Chinese) and Singapore (in English): moving trains, a trip planner, station histories, a timeline and your own DIY lines.

上海地铁（中文）和新加坡地铁（英文）互动线路图：模拟运行、路线规划、车站历史、历史时间轴，还可以自己画线路。

**Open the map in your browser 在浏览器中打开：** https://jimmyjutq.github.io/underadar-26/

**On a phone 手机上：** open the link, then choose **Add to Home Screen** (iPhone: Safari → Share; Android: the browser menu). It opens like an app and works offline.
打开链接，再选择**添加到主屏幕**（iPhone：Safari → 分享；Android：浏览器菜单）。可以像应用一样打开，离线也能用。

## Download 下载

Get the Mac or Windows file from **Releases** on the right of this page.
在本页右侧的 **Releases** 下载 Mac 或 Windows 版本。

The app is not signed with a paid certificate, so your computer shows a warning the first time.
应用没有购买签名证书，第一次打开时会出现安全提示。

- **Mac:** drag the app into Applications and open it once. Then go to System Settings → Privacy & Security and click **Open Anyway**.
  把应用拖进“应用程序”，先打开一次，再到“系统设置”→“隐私与安全性”，点击**仍要打开**。
- **Windows:** click **More info**, then **Run anyway**.
  点击**更多信息**，再点击**仍要运行**。

## About 说明

Unofficial personal project, not affiliated with Shanghai Metro, SMRT, SBS Transit or LTA. Logos belong to their owners. Trains are simulated, not live.

个人非官方项目，与上海地铁、SMRT、SBS Transit、LTA 无关联，标志归各自所有者所有。列车为模拟运行，并非实时数据。

Data: LTA DataMall, OpenStreetMap contributors via cheeaun/sgraildata (ODbL), Wikipedia (CC BY-SA), Baidu Baike. Photos of Singapore trains: Wikimedia Commons, credited under each picture. The drawings of Shanghai trains belong to their original artists. Photo of the refurbished Line 3 train: [Hatsuchiri](https://commons.wikimedia.org/wiki/File:PM216%E5%9E%8B03001%E5%8F%B7%E8%BD%A6%E7%BB%84%E5%87%BA%E7%AB%99.jpg), CC BY-SA 4.0, cropped.

## Files

- `docs/` is the website, and the app shows the same files. Change it once and both change.
- `main.js` is the app window, and `update.js` keeps its map up to date.
- `docs/files.json` lists the files of the newest version with their checksums. The app reads it to find updates.
- `npm install`, then `npm start`, runs the app on your own computer.
