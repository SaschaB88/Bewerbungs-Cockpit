"use strict";

// Rendert HTML in einem unsichtbaren Fenster ohne Preload und ohne JavaScript
// und druckt es als A4-PDF im Querformat.

const { BrowserWindow } = require("electron");
const { PDF_FOOTER_TEMPLATE } = require("../src/proofExport");

async function renderPdf(html) {
  const win = new BrowserWindow({
    show: false,
    width: 1123,
    height: 794,
    backgroundColor: "#ffffff",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      javascript: false,
    },
  });
  try {
    await win.loadURL("data:text/html;charset=UTF-8," + encodeURIComponent(html));
    return await win.webContents.printToPDF({
      landscape: true,
      pageSize: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: PDF_FOOTER_TEMPLATE,
    });
  } finally {
    win.destroy();
  }
}

module.exports = { renderPdf };
