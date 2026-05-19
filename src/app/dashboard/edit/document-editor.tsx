"use client";

/* eslint-disable @next/next/no-img-element */

import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import Link from "next/link";

type DocumentPage = {
  pageNumber: number;
  imageUrl: string;
  thumbnailUrl: string;
  ocrImageUrl: string;
  ocrMarkdown: string;
  ocrStatus: "pending" | "running" | "done" | "error";
  ocrProgress: number;
};

type OcrModule = typeof import("tesseract.js");

type OcrWord = {
  text: string;
  confidence: number;
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
};

type OcrLine = {
  text: string;
  bbox: OcrWord["bbox"];
  words: OcrWord[];
};

type OcrParagraph = {
  lines: OcrLine[];
};

type OcrBlock = {
  paragraphs: OcrParagraph[];
};

type OcrPageData = {
  blocks: OcrBlock[] | null;
  confidence: number;
  text: string;
};

function isPdf(filename: string) {
  return filename.toLowerCase().endsWith(".pdf");
}

function escapeCodeFence(value: string) {
  return value.replaceAll("```", "'''");
}

function normalizeOcrText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function buildSpatialLayout(data: OcrPageData) {
  const lines =
    data.blocks
      ?.flatMap((block) => block.paragraphs)
      .flatMap((paragraph) => paragraph.lines)
      .filter((line) => line.words.length > 0) ?? [];

  if (lines.length === 0) {
    return data.text.trim();
  }

  const allWords = lines.flatMap((line) => line.words);
  const minX = Math.min(...allWords.map((word) => word.bbox.x0));
  const maxX = Math.max(...allWords.map((word) => word.bbox.x1));
  const averageLineHeight =
    lines.reduce((total, line) => total + (line.bbox.y1 - line.bbox.y0), 0) /
    lines.length;
  const pageWidth = Math.max(maxX - minX, 1);
  const outputColumns = 96;
  const sortedLines = [...lines].sort((left, right) => {
    const yDistance = left.bbox.y0 - right.bbox.y0;
    if (Math.abs(yDistance) > averageLineHeight * 0.45) return yDistance;
    return left.bbox.x0 - right.bbox.x0;
  });
  const output: string[] = [];
  let previousY = sortedLines[0]?.bbox.y0 ?? 0;

  for (const line of sortedLines) {
    const yGap = line.bbox.y0 - previousY;
    if (output.length > 0 && yGap > averageLineHeight * 1.8) {
      const blankLines = Math.min(3, Math.round(yGap / averageLineHeight) - 1);
      for (let index = 0; index < blankLines; index += 1) {
        output.push("");
      }
    }

    const sortedWords = [...line.words].sort(
      (left, right) => left.bbox.x0 - right.bbox.x0
    );
    let row = "";

    for (const word of sortedWords) {
      const text = normalizeOcrText(word.text);
      if (!text) continue;

      const column = Math.max(
        0,
        Math.round(((word.bbox.x0 - minX) / pageWidth) * outputColumns)
      );
      const padding = Math.max(1, column - row.length);
      row += `${" ".repeat(padding)}${text}`;
    }

    output.push(row.trimEnd());
    previousY = line.bbox.y0;
  }

  return output.join("\n").trim();
}

function buildOcrMarkdown(data: OcrPageData) {
  const layout = buildSpatialLayout(data) || "未识别到文字。";
  const confidence = Number.isFinite(data.confidence)
    ? Math.round(data.confidence)
    : null;

  return [
    "### 原始版面",
    "",
    confidence === null ? "" : `识别置信度：**${confidence}%**`,
    "",
    "```text",
    escapeCodeFence(layout),
    "```"
  ]
    .filter((line, index, lines) => line || lines[index - 1] !== "")
    .join("\n");
}

function renderMarkdown(markdown: string) {
  const nodes: ReactNode[] = [];
  const lines = markdown.split("\n");
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (line.startsWith("```")) {
      const codeLines: string[] = [];
      index += 1;

      while (index < lines.length && !lines[index].startsWith("```")) {
        codeLines.push(lines[index]);
        index += 1;
      }

      nodes.push(<pre key={nodes.length}>{codeLines.join("\n")}</pre>);
      index += 1;
      continue;
    }

    if (line.startsWith("### ")) {
      nodes.push(<h3 key={nodes.length}>{line.slice(4)}</h3>);
      index += 1;
      continue;
    }

    if (line.trim() === "") {
      index += 1;
      continue;
    }

    const boldParts = line.split(/(\*\*[^*]+\*\*)/g);
    nodes.push(
      <p key={nodes.length}>
        {boldParts.map((part, partIndex) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={partIndex}>{part.slice(2, -2)}</strong>
          ) : (
            part
          )
        )}
      </p>
    );
    index += 1;
  }

  return nodes;
}

function getCanvasContext(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d", {
    willReadFrequently: true
  });

  if (!context) {
    throw new Error("无法创建页面图像。");
  }

  return context;
}

function enhanceCanvasForOcr(sourceCanvas: HTMLCanvasElement) {
  const targetWidth = Math.max(sourceCanvas.width, 2600);
  const scale = targetWidth / sourceCanvas.width;
  const targetCanvas = document.createElement("canvas");
  const targetContext = getCanvasContext(targetCanvas);

  targetCanvas.width = targetWidth;
  targetCanvas.height = Math.round(sourceCanvas.height * scale);
  targetContext.fillStyle = "#ffffff";
  targetContext.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
  targetContext.imageSmoothingEnabled = true;
  targetContext.imageSmoothingQuality = "high";
  targetContext.drawImage(sourceCanvas, 0, 0, targetCanvas.width, targetCanvas.height);

  const imageData = targetContext.getImageData(
    0,
    0,
    targetCanvas.width,
    targetCanvas.height
  );
  const data = imageData.data;

  for (let index = 0; index < data.length; index += 4) {
    const gray = data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114;
    const contrasted = Math.max(0, Math.min(255, (gray - 128) * 1.45 + 128));
    const value = contrasted > 218 ? 255 : contrasted < 175 ? 0 : contrasted;

    data[index] = value;
    data[index + 1] = value;
    data[index + 2] = value;
    data[index + 3] = 255;
  }

  targetContext.putImageData(imageData, 0, 0);

  return targetCanvas.toDataURL("image/png");
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("图片加载失败。"));
    image.src = url;
  });
}

async function prepareImageForOcr(imageUrl: string) {
  const image = await loadImage(imageUrl);
  const canvas = document.createElement("canvas");
  const context = getCanvasContext(canvas);

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);

  return enhanceCanvasForOcr(canvas);
}

async function renderPdfPages(fileUrl: string) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.mjs",
    import.meta.url
  ).toString();

  const response = await fetch(fileUrl);
  const data = await response.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data }).promise;
  const pages: DocumentPage[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const imageViewport = page.getViewport({ scale: 2.2 });
    const imageCanvas = document.createElement("canvas");
    const imageContext = getCanvasContext(imageCanvas);

    imageCanvas.width = imageViewport.width;
    imageCanvas.height = imageViewport.height;

    await page.render({
      canvasContext: imageContext,
      viewport: imageViewport
    }).promise;

    const ocrViewport = page.getViewport({ scale: 4 });
    const ocrCanvas = document.createElement("canvas");
    const ocrContext = getCanvasContext(ocrCanvas);

    ocrCanvas.width = ocrViewport.width;
    ocrCanvas.height = ocrViewport.height;

    await page.render({
      canvasContext: ocrContext,
      viewport: ocrViewport
    }).promise;

    const thumbnailViewport = page.getViewport({ scale: 0.25 });
    const thumbnailCanvas = document.createElement("canvas");
    const thumbnailContext = getCanvasContext(thumbnailCanvas);

    thumbnailCanvas.width = thumbnailViewport.width;
    thumbnailCanvas.height = thumbnailViewport.height;

    await page.render({
      canvasContext: thumbnailContext,
      viewport: thumbnailViewport
    }).promise;

    pages.push({
      pageNumber,
      imageUrl: imageCanvas.toDataURL("image/png"),
      thumbnailUrl: thumbnailCanvas.toDataURL("image/png"),
      ocrImageUrl: enhanceCanvasForOcr(ocrCanvas),
      ocrMarkdown: "",
      ocrStatus: "pending",
      ocrProgress: 0
    });
  }

  return pages;
}

export default function DocumentEditor({
  filename,
  userEmail
}: {
  filename: string;
  userEmail: string;
}) {
  const fileUrl = useMemo(
    () => `/api/files/${encodeURIComponent(filename)}`,
    [filename]
  );
  const [pages, setPages] = useState<DocumentPage[]>([]);
  const [activePage, setActivePage] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [ocrPanelWidth, setOcrPanelWidth] = useState(380);
  const [isResizing, setIsResizing] = useState(false);
  const editorGridRef = useRef<HTMLElement>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadDocument() {
      setLoadError("");
      setPages([]);
      setActivePage(0);

      try {
        if (isPdf(filename)) {
          const renderedPages = await renderPdfPages(fileUrl);
          if (isMounted) setPages(renderedPages);
          return;
        }

        const ocrImageUrl = await prepareImageForOcr(fileUrl);

        if (isMounted) {
          setPages([
            {
              pageNumber: 1,
              imageUrl: fileUrl,
              thumbnailUrl: fileUrl,
              ocrImageUrl,
              ocrMarkdown: "",
              ocrStatus: "pending",
              ocrProgress: 0
            }
          ]);
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error instanceof Error ? error.message : "文件加载失败。");
        }
      }
    }

    void loadDocument();

    return () => {
      isMounted = false;
    };
  }, [fileUrl, filename]);

  useEffect(() => {
    const page = pages[activePage];
    if (!page || page.ocrStatus !== "pending") return;
    const pageImageUrl = page.imageUrl;
    const pageOcrImageUrl = page.ocrImageUrl;

    async function runOcr() {
      setPages((currentPages) =>
        currentPages.map((currentPage, index) =>
          index === activePage
            ? { ...currentPage, ocrStatus: "running", ocrProgress: 0 }
            : currentPage
        )
      );

      try {
        const tesseract = (await import("tesseract.js")) as OcrModule;
        const worker = await tesseract.createWorker(
          "jpn+eng",
          undefined,
          {
            logger: (message) => {
              if (
                !isMountedRef.current ||
                message.status !== "recognizing text"
              ) {
                return;
              }
              setPages((currentPages) =>
                currentPages.map((currentPage, index) =>
                  index === activePage && currentPage.imageUrl === pageImageUrl
                    ? {
                        ...currentPage,
                        ocrProgress: Math.round((message.progress ?? 0) * 100)
                      }
                    : currentPage
                )
              );
            }
          }
        );
        await worker.setParameters({
          preserve_interword_spaces: "1",
          tessedit_pageseg_mode: tesseract.PSM.SPARSE_TEXT,
          user_defined_dpi: "300"
        });
        const result = await worker.recognize(pageOcrImageUrl);
        await worker.terminate();

        if (!isMountedRef.current) return;

        setPages((currentPages) =>
          currentPages.map((currentPage, index) =>
            index === activePage && currentPage.imageUrl === pageImageUrl
              ? {
                  ...currentPage,
                  ocrMarkdown: buildOcrMarkdown(result.data),
                  ocrStatus: "done",
                  ocrProgress: 100
                }
              : currentPage
          )
        );
      } catch {
        if (!isMountedRef.current) return;
        setPages((currentPages) =>
          currentPages.map((currentPage, index) =>
            index === activePage && currentPage.imageUrl === pageImageUrl
              ? {
                  ...currentPage,
                  ocrMarkdown:
                    "### 识别失败\n\nOCR 识别失败，请确认文件内容清晰或稍后重试。",
                  ocrStatus: "error",
                  ocrProgress: 0
                }
              : currentPage
          )
        );
      }
    }

    void runOcr();
  }, [activePage, pages]);

  const currentPage = pages[activePage];
  const editorGridStyle = {
    "--ocr-panel-width": `${ocrPanelWidth}px`
  } as CSSProperties;

  function updateOcrPanelWidth(clientX: number) {
    const grid = editorGridRef.current;
    if (!grid) return;

    const rect = grid.getBoundingClientRect();
    const fixedThumbnailWidth = 150;
    const resizeHandleWidth = 10;
    const totalGapWidth = 36;
    const minPreviewWidth = 320;
    const minOcrWidth = 300;
    const availableWidth =
      rect.width - fixedThumbnailWidth - resizeHandleWidth - totalGapWidth;
    const maxOcrWidth = Math.max(minOcrWidth, availableWidth - minPreviewWidth);
    const nextWidth = Math.min(
      Math.max(rect.right - clientX, minOcrWidth),
      maxOcrWidth
    );

    setOcrPanelWidth(nextWidth);
  }

  function handleResizePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (window.innerWidth <= 980) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
    setIsResizing(true);
    updateOcrPanelWidth(event.clientX);
  }

  function handleResizePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (!isResizing) return;

    updateOcrPanelWidth(event.clientX);
  }

  function stopResizing() {
    setIsResizing(false);
  }

  return (
    <main className={`editor-shell ${isResizing ? "is-resizing" : ""}`}>
      <header className="editor-header">
        <div>
          <p className="eyebrow">编辑模式</p>
          <h1>{filename}</h1>
          <p className="editor-meta">{userEmail}</p>
        </div>
        <div className="editor-actions">
          <Link className="logout-button" href="/dashboard">
            继续上传
          </Link>
          <form action="/api/logout" method="post">
            <button className="logout-button" type="submit">
              退出
            </button>
          </form>
        </div>
      </header>

      <section
        className="editor-grid"
        ref={editorGridRef}
        style={editorGridStyle}
      >
        <aside className="thumbnail-rail" aria-label="页面缩略图">
          {pages.length === 0 && <p className="panel-note">正在生成预览...</p>}
          {pages.map((page, index) => (
            <button
              className={`thumbnail-button ${index === activePage ? "is-active" : ""}`}
              key={page.pageNumber}
              onClick={() => setActivePage(index)}
              type="button"
            >
              <img src={page.thumbnailUrl} alt={`第 ${page.pageNumber} 页缩略图`} />
              <span>第 {page.pageNumber} 页</span>
            </button>
          ))}
        </aside>

        <section className="page-preview" aria-label="当前页面">
          {loadError && <p className="error-text">{loadError}</p>}
          {currentPage ? (
            <img src={currentPage.imageUrl} alt={`第 ${currentPage.pageNumber} 页`} />
          ) : (
            <p className="panel-note">等待文件加载...</p>
          )}
        </section>

        <button
          aria-label="调整 OCR 区域宽度"
          aria-orientation="vertical"
          className="resize-handle"
          onPointerCancel={stopResizing}
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={stopResizing}
          role="separator"
          type="button"
        />

        <aside className="ocr-panel" aria-label="OCR 识别结果">
          <div className="ocr-panel-head">
            <div>
              <p className="eyebrow">OCR 数据</p>
              <h2>{currentPage ? `第 ${currentPage.pageNumber} 页` : "未选择页面"}</h2>
            </div>
            {currentPage?.ocrStatus === "running" && (
              <span>{currentPage.ocrProgress}%</span>
            )}
          </div>
          <div className="ocr-markdown">
            {currentPage?.ocrStatus === "pending" && <p>等待识别...</p>}
            {currentPage?.ocrStatus === "running" && <p>正在识别文字...</p>}
            {(currentPage?.ocrStatus === "done" ||
              currentPage?.ocrStatus === "error") &&
              renderMarkdown(currentPage.ocrMarkdown)}
          </div>
        </aside>
      </section>
    </main>
  );
}
