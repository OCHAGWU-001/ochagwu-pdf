#!/usr/bin/env python3
"""Build OCHAGWU PDF MSIX on Linux (MakeAppx-equivalent container).

Same proven method as calculus-calculator/windows/build-msix.py:
ZIP64 container, 64 KiB block deflate, AppxBlockMap.xml with SHA-256
per block. Unsigned — Microsoft Store re-signs on submission.

Identity Name is a placeholder (OCHAGWU.OCHAGWUPDF): before Store
submission, reserve the app name in Partner Center and replace the
Identity Name/Publisher below with the exact values Partner Center
assigns, then rebuild. Publisher CN below is Isaac's existing OCHAGWU
Store publisher id (from the live Calculus Calculator package).
"""
import base64, binascii, hashlib, os, struct, sys, zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.0.0.0"
BLOCK = 65536
DOS_DATE = 33

MANIFEST = f'''<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10" xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10" xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities" IgnorableNamespaces="uap rescap">
<Identity Name="OCHAGWU.OCHAGWUPDF" Publisher="CN=842A765F-A754-4A08-90F0-3826F04445FE" Version="{VERSION}" ProcessorArchitecture="x64"/>
<Properties><DisplayName>OCHAGWU PDF (Documents)</DisplayName><PublisherDisplayName>OCHAGWU</PublisherDisplayName><Logo>Assets\\StoreLogo.png</Logo></Properties>
<Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0"/></Dependencies>
<Resources><Resource Language="en-us"/></Resources>
<Applications><Application Id="OchagwuPdf" Executable="OchagwuPdf.exe" EntryPoint="Windows.FullTrustApplication">
<uap:VisualElements DisplayName="OCHAGWU PDF (Documents)" Description="Compress PDFs to an exact size, merge, split and build application packs — fully offline." BackgroundColor="transparent" Square150x150Logo="Assets\\Square150x150Logo.png" Square44x44Logo="Assets\\Square44x44Logo.png">
<uap:DefaultTile Wide310x150Logo="Assets\\Wide310x150Logo.png" Square310x310Logo="Assets\\Square310x310Logo.png"/>
<uap:LockScreen Notification="badge" BadgeLogo="Assets\\LockScreenLogo.png"/></uap:VisualElements></Application></Applications>
<Capabilities><rescap:Capability Name="runFullTrust"/></Capabilities></Package>
'''

CONTENT_TYPES = '''<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="exe" ContentType="application/x-msdownload"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="xml" ContentType="application/vnd.ms-appx.manifest+xml"/>
  <Override PartName="/AppxManifest.xml" ContentType="application/vnd.ms-appx.manifest+xml"/>
  <Override PartName="/AppxBlockMap.xml" ContentType="application/vnd.ms-appx.blockmap+xml"/>
</Types>'''

def block_deflate(data):
    comp = zlib.compressobj(6, zlib.DEFLATED, -15)
    segments = []
    for i in range(0, len(data), BLOCK):
        segments.append(comp.compress(data[i:i + BLOCK]) + comp.flush(zlib.Z_FULL_FLUSH))
    return b"".join(segments) + comp.flush(zlib.Z_FINISH), [len(s) for s in segments]

def prepare(name, data):
    compressed, seg_sizes = block_deflate(data) if data else (b"", [])
    if data and len(compressed) < len(data):
        return {"name": name, "data": data, "method": 8,
                "stored": compressed, "block_sizes": seg_sizes}
    return {"name": name, "data": data, "method": 0,
            "stored": data, "block_sizes": [None] * max(1, -(-len(data) // BLOCK))}

def blockmap_xml(entries):
    lines = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
             '<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" '
             'HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">']
    for e in entries:
        name = e["name"].replace("/", "\\")
        lfh_size = 30 + len(e["name"].encode())
        lines.append(f'  <File Name="{name}" Size="{len(e["data"])}" LfhSize="{lfh_size}">')
        blocks = [e["data"][i:i + BLOCK] for i in range(0, len(e["data"]), BLOCK)] or [b""]
        for block, seg_size in zip(blocks, e["block_sizes"]):
            digest = base64.b64encode(hashlib.sha256(block).digest()).decode()
            size_attr = f' Size="{seg_size}"' if seg_size is not None else ""
            lines.append(f'    <Block Hash="{digest}"{size_attr}/>')
        lines.append("  </File>")
    lines.append("</BlockMap>")
    return ("\r\n".join(lines) + "\r\n").encode()

def write_msix(path, entries):
    out = bytearray(); central = []
    for e in entries:
        name = e["name"].encode()
        crc = binascii.crc32(e["data"]) & 0xFFFFFFFF
        offset = len(out)
        out += struct.pack("<IHHHHHIIIHH", 0x04034B50, 20, 0, e["method"],
                           0, DOS_DATE, crc, len(e["stored"]), len(e["data"]),
                           len(name), 0)
        out += name; out += e["stored"]
        central.append(struct.pack(
            "<IHHHHHHIIIHHHHHII", 0x02014B50, 45, 20, 0, e["method"],
            0, DOS_DATE, crc, len(e["stored"]), len(e["data"]),
            len(name), 0, 0, 0, 0, 0, offset) + name)
    cd_offset = len(out); cd = b"".join(central); out += cd
    zip64_offset = len(out)
    out += struct.pack("<IQHHIIQQQQ", 0x06064B50, 44, 45, 45, 0, 0,
                       len(entries), len(entries), len(cd), cd_offset)
    out += struct.pack("<IIQI", 0x07064B50, 0, zip64_offset, 1)
    out += struct.pack("<IHHHHIIH", 0x06054B50, 0, 0, 0xFFFF, 0xFFFF,
                       0xFFFFFFFF, 0xFFFFFFFF, 0)
    with open(path, "wb") as fh:
        fh.write(out)
    return len(out)

def main():
    exe_src = os.path.join(ROOT, "builds", "OchagwuPdf.exe")
    if not os.path.exists(exe_src):
        sys.exit("builds/OchagwuPdf.exe missing — build Windows first")
    payload = {"AppxManifest.xml": MANIFEST.encode(),
               "OchagwuPdf.exe": open(exe_src, "rb").read()}
    assets_dir = os.path.join(ROOT, "windows", "msix-assets")
    for fn in sorted(os.listdir(assets_dir)):
        payload[f"Assets/{fn}"] = open(os.path.join(assets_dir, fn), "rb").read()
    payload_entries = [prepare(n, payload[n]) for n in sorted(payload)]
    entries = payload_entries + [
        prepare("[Content_Types].xml", CONTENT_TYPES.encode()),
        prepare("AppxBlockMap.xml", blockmap_xml(payload_entries)),
    ]
    for e in entries[-2:]:
        e.update(method=0, stored=e["data"])
    out = os.path.join(ROOT, "builds", f"OchagwuPdf_{VERSION}_x64.msix")
    size = write_msix(out, entries)
    print(out, size, "(unsigned; Store re-signs)")

if __name__ == "__main__":
    main()
