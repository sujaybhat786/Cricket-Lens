// Crop each photo to a 4:5 portrait around the subject's face (macOS Vision).
// Skips images with no clear face or with two similar-sized faces, where the
// subject would be a guess. Usage: swift crop_photos.swift <in dir> <out dir>
import Foundation
import Vision
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let a = CommandLine.arguments
let files = try! FileManager.default.contentsOfDirectory(atPath: a[1]).filter { $0.hasSuffix(".img") }.sorted()
try? FileManager.default.createDirectory(atPath: a[2], withIntermediateDirectories: true)
let lock = NSLock()
DispatchQueue.concurrentPerform(iterations: files.count) { i in
  let id = String(files[i].dropLast(4))
  func say(_ s: String) { lock.lock(); print(id, s); lock.unlock() }
  guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: a[1] + "/" + files[i]) as CFURL, nil),
        let img = CGImageSourceCreateThumbnailAtIndex(src, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true,
          kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 1600] as CFDictionary) else { say("unreadable"); return }
  let req = VNDetectFaceRectanglesRequest()
  try? VNImageRequestHandler(cgImage: img, options: [:]).perform([req])
  let W = Double(img.width), H = Double(img.height)
  let f = (req.results ?? []).map { $0.boundingBox }.sorted { $0.width * $0.height > $1.width * $1.height }
  guard let b = f.first, b.width * W >= 34 else { say("noface"); return }
  if f.count > 1, f[1].width > b.width * 0.72 { say("ambiguous"); return }
  let fw = b.width * W, cx = b.midX * W, cy = (1 - b.midY) * H
  var w = min(fw * 2.5, W, H * 0.8); var h = w * 1.25
  if h > H { h = H; w = h * 0.8 }
  let x = max(0, min(W - w, cx - w / 2)), y = max(0, min(H - h, cy - h * 0.44))
  guard let c = img.cropping(to: CGRect(x: x, y: y, width: w, height: h)),
        let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[2] + "/" + id + ".png") as CFURL, UTType.png.identifier as CFString, 1, nil) else { say("fail"); return }
  CGImageDestinationAddImage(d, c, nil); CGImageDestinationFinalize(d); say("ok \(Int(w))")
}
