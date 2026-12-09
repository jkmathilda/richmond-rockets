#!/usr/bin/env python3
"""Import the WordPress REST snapshot of richmondrockets.org into src/data/*.json
and mirror referenced uploads into public/wp/wp-content/uploads/.

Stdlib only. Re-runnable: existing media files are skipped.

    python3 -I scripts/import/import_wp.py              # import + download media
    python3 -I scripts/import/import_wp.py --no-download

See scripts/import/README.md.
"""
import argparse
import concurrent.futures as cf
import html as htmlmod
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
SNAP = os.path.join(HERE, "snapshot")
API = os.path.join(SNAP, "api")
REF_HTML = os.path.join(SNAP, "html")
DATA_OUT = os.path.join(ROOT, "src", "data")
PUBLIC = os.path.join(ROOT, "public")
ORIGIN = "https://www.richmondrockets.org"
UPLOADS_PREFIX = "/wp/wp-content/uploads/"
DISALLOWED = ("wc-logs/", "woocommerce_transient_files/", "woocommerce_uploads/")
MEDIA_EXT = {
    "jpg", "jpeg", "png", "gif", "webp", "svg", "bmp", "ico", "avif",
    "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "rtf",
    "odt", "ods", "zip", "mp3", "mp4", "mov", "m4a",
}

# --------------------------------------------------------------------------
# Editorial decisions (reviewed by hand against the snapshot).

# Pages whose public HTML exposes member personal data that was never meant
# to be public-facing content. Entry is kept, html blanked.
PRIVACY_EXCLUDED = {
    1826: "Internal report: table of COVID health-declaration submissions with names and visit dates of members (many minors).",
    1852: "Internal attendance form whose options list the full roster of named skaters (minors) by training group.",
    1965: "Internal report: per-session attendance submissions naming individual skaters, volunteers and trial participants.",
}

# Whole-page WooCommerce shells: replace the entire body with a placeholder.
WOO_PAGES = {3814: "woocommerce-cart", 3815: "woocommerce-checkout", 3816: "woocommerce-my-account"}

# Links that do not map 1:1 to a known path (checked against the live site).
PATH_ALIASES = {
    "/forms-documents/": "/documents/",  # live 301 -> /documents/
    "/contact/": "/contact-us/",  # live 301 -> /contact-us/
    "/covid-19-safety-plan/": "/safety-plan/",  # live 301
    "/spring-pre/": "/contact-us/",  # live 301 -> /contact/ -> /contact-us/
    "/RRSSC-Communicable-Disease-Response-Plan.pdf":
        "/wp/wp-content/uploads/2021/08/RRSSC-Communicable-Disease-Response-Plan-20210808.pdf",  # live 301
}
# ?page_id=65 is a 404 on the live site; link text is always "Membership".
EXTRA_ID_PATHS = {65: "/membership-fees/"}

# Internal links that were already dead (404) on the live site: the link is
# removed and its text kept. /user/Photos/ was a pre-WordPress photo album,
# /sheet/ a sign-up sheet plugin that no longer exists.
DEAD_LINK_PREFIXES = ("/user/Photos/", "/sheet/")

# Images hot-linked from other sites that no longer exist there (404), so they
# showed as broken images on the live site too. The <img> is removed.
DEAD_EXTERNAL_IMAGES = (
    "https://www.viasport.ca/sites/default/files/Logos/viaSport-BCID-lockup-rgb-pos.jpg",
)

# Content corrections ("If anything collides, follow 2026-27 information": the website
# manager's rule). Pages that present themselves as current but still carry text that
# contradicts a 2026-27 source are corrected here, after cleaning. Each patch replaces
# `old` (exact cleaned HTML, must occur exactly once) with `new`; the import stops with an
# error if `old` is no longer found, so a changed snapshot is never patched blindly.
# Only current pages are patched: dated posts and past-season pages stay as they were.
# The original wording stays in snapshot/api/pages.json. WordPress HTML often contains
# non-breaking spaces: write them as   in `old`. The applied patches are listed in
# last-run.json ("contentPatches").
CONTENT_PATCHES = [
    {
        "path": "/membership-fees/",
        "old": '<td width="108"><strong>Beginner/New<br />\nGroup 1**\u00a0</strong></td>',
        "new": '<td width="108"><strong>Beginner/Development<br />\nGroup 1**\u00a0</strong></td>',
        "reason": "Group 1 name in the lesson table.",
        "source": "/practices/ 2026-2027 Fall/Winter schedule: 'Group 1 Beginner/Development'.",
    },
    {
        "path": "/membership-fees/",
        "old": ('<div>3:30-4:15 Gr 1A</div>\n<div>4:15-5:00 Gr 1B</div>\n</td>\n'
                '<td width="25"></td>\n<td width="148">2:30-3:30</td>'),
        "new": '<div>4:00-5:00</div>\n</td>\n<td width="25"></td>\n<td width="148">2:30-4:00</td>',
        "reason": "Sunday lesson times (old: Group 1A 3:30-4:15, Group 1B 4:15-5:00, Group 2 2:30-3:30).",
        "source": "/practices/ 2026-2027 Fall/Winter schedule: Sunday Group 1 4:00-5:00 on-ice, "
                  "Group 2 2:30-4:00 on-ice (one Group 1, no 1A/1B).",
    },
    {
        "path": "/membership-fees/",
        "old": ('<div>**Group 1 Sundays:\u00a0 Skaters will be placed in the appropriate skills group based on '
                'the\u00a0Coach evaluation and Program Coordinator.</div>'),
        "new": ('<div>**Group 1 skaters must have minimal fundamental skating skills, assessment is done during '
                'Try-Speed Skating sessions.  Final group placement into Group 1 or Group 2 is determined by the '
                'club following coach assessment for all skaters. Times shown are on-ice times; dryland times are '
                'on the <a href="/practices/">Practice Schedule</a>.</div>'),
        "reason": "The old footnote described Sunday sub-groups of Group 1 (1A/1B), which 2026-27 no longer has.",
        "source": "/practices/ 2026-2027 schedule footnote (quoted) and its dryland times.",
    },
    {
        "path": "/membership-fees/",
        "old": ('<p>Parent volunteers are required to participate at the Richmond Rockets Oval Challenge interclub '
                'meet in February and at least one of the Richmond Oval sanctioned events. A minimum of 16 hours '
                '(per skater family) are required to fulfill your obligation to the Club. However, due to the '
                'evolving provincial health guidelines and restrictions our volunteer coordinator will contact you '
                'on required tasks and quantity of hours needed.</p>'),
        "new": ('<p>For the Regular Season (Fall/Winter), a minimum of 20 hours (per skater family) is required to '
                'fulfill your obligation to the Club. Our volunteer coordinator will contact you on required '
                'tasks/volunteer activities and quantity of hours needed. See the '
                '<a href="/volunteer-agreement/">RRSSC Volunteer Agreement</a>.</p>'),
        "reason": "Minimum volunteer hours (old: 16 hours plus two mandatory events and a COVID-era caveat; "
                  "the Agreement names no mandatory events).",
        "source": "/volunteer-agreement/ (RRSSC Volunteer Agreement, 2026-10-26), quoted.",
    },
    {
        "path": "/membership-fees/",
        "old": ('<p><span style="color: #2a2a2a;"><span style="font-size: medium;"><em><strong>Please email '
                '<a href="mailto:info@richmondrockets.org">info@richmondrockets.org</a> to arrange in advance'
                '</strong> the introductory trial session(s).</em></span></span></p>'),
        "new": ('<p><span style="color: #2a2a2a;"><span style="font-size: medium;"><em><strong>New skaters are '
                'entered into the Waitlist system (<a href="/contact-us/">click here</a>).</strong> The Registrar '
                'will contact you and send you a link to register for a 2-day Try Speed Skating session.'
                '</em></span></span></p>'),
        "reason": "How to get a Try Speed Skating trial (old: email info@ to arrange it in advance).",
        "source": "/documents/ 'Fall 2026-2027 Regular Season Registration Process', step 2, quoted.",
    },
]

PLACEHOLDER = '<div class="rr-form-placeholder" data-form="{}">This form is not yet available on the new site.</div>'


def apply_content_patches(records):
    """Apply CONTENT_PATCHES to the cleaned `html` of the records (pages, posts, ...) in place.
    Stops the import if a patch's page is missing or its old text is not found exactly once."""
    by_path = {}
    for r in records:
        by_path.setdefault(r["path"], []).append(r)
    applied = []
    for n, patch in enumerate(CONTENT_PATCHES, 1):
        recs = by_path.get(patch["path"], [])
        if len(recs) != 1:
            sys.exit("CONTENT_PATCHES #%d: expected one page at %s, found %d" % (n, patch["path"], len(recs)))
        rec = recs[0]
        count = rec["html"].count(patch["old"])
        if count != 1:
            sys.exit("CONTENT_PATCHES #%d (%s): old text found %d times (expected 1); the snapshot has changed, "
                     "review this patch.\n  old: %r" % (n, patch["path"], count, patch["old"][:160]))
        rec["html"] = rec["html"].replace(patch["old"], patch["new"])
        applied.append("%s: %s" % (patch["path"], patch["reason"]))
    return applied


def load(name):
    with open(os.path.join(API, name), encoding="utf-8") as f:
        return json.load(f)


def url_path(link):
    p = urllib.parse.urlparse(link).path or "/"
    p = urllib.parse.unquote(p)
    if not p.endswith("/"):
        p += "/"
    return p


# --------------------------------------------------------------------------
# HTML cleaning

SAFE_ENTITY_CHARS = re.compile(r"[A-Za-z0-9@._+\-]")


def _decode_safe_entity(m):
    txt = m.group(0)
    try:
        if txt[2] in "xX":
            ch = chr(int(txt[3:-1], 16))
        else:
            ch = chr(int(txt[2:-1]))
    except (ValueError, OverflowError):
        return txt
    return ch if SAFE_ENTITY_CHARS.fullmatch(ch) else txt


class Cleaner:
    def __init__(self, id_paths, known_paths, media_by_url=None):
        self.id_paths = id_paths
        self.known_paths = known_paths
        self.media_by_url = media_by_url or {}  # site path of any media file / attachment page -> media item
        self.form_log = {}  # key -> list of form ids
        self.unresolved_links = set()

    def placeholder(self, key, form_id):
        self.form_log.setdefault(key, []).append(form_id)
        return PLACEHOLDER.format(form_id)

    def replace_forms(self, h, key):
        # Newsletter plugin (wrapper div + form)
        h = re.sub(
            r'<div class="tnp tnp-subscription[^"]*">\s*<form\b.*?</form>\s*</div>',
            lambda m: self.placeholder(key, "newsletter"), h, flags=re.S | re.I)
        # Forminator: drop the empty render stub preceding each form
        h = re.sub(r'<div class="forminator-ui[^"]*"[^>]*>\s*(?:<br\s*/?>)?\s*</div>', "", h, flags=re.I)

        def form_sub(m):
            tag = m.group(0)
            fid = re.search(r'data-form-id="(\d+)"', tag) or re.search(r'forminator-module-(\d+)', tag)
            if "forminator" in tag[:600] and fid:
                kind = "poll" if "forminator-poll" in tag[:600] else "form"
                return self.placeholder(key, "forminator-%s-%s" % (kind, fid.group(1)))
            return self.placeholder(key, "form")

        h = re.sub(r"<form\b.*?</form>", form_sub, h, flags=re.S | re.I)
        # Shortcodes for form plugins that never rendered
        h = re.sub(r"\[ays_survey[^\]]*\]", lambda m: self.placeholder(key, "ays-survey"), h)
        h = re.sub(r"\[yikes-mailchimp[^\]]*\]", lambda m: self.placeholder(key, "mailchimp-signup"), h)
        h = re.sub(r"\[(?:pta_)?sign_up_sheet[^\]]*\]", lambda m: self.placeholder(key, "sign-up-sheet"), h)
        # unwrap placeholders that ended up inside <p> (or a styled <span> inside <p>)
        h = re.sub(r"<p>\s*(?:<span[^>]*>)?\s*(<div class=\"rr-form-placeholder\"[^>]*>[^<]*</div>)\s*(?:</span>)?\s*</p>",
                   r"\1", h)
        return h

    def rewrite_url(self, url):
        """Turn an absolute internal URL (or path) into the static-site path."""
        m = re.match(r"(?i)^(?:https?:)?//(?:www\.)?richmondrockets\.org(?=[/?#]|$)", url)
        if m:
            url = url[m.end():] or "/"
            if not url.startswith("/"):
                url = "/" + url
        if not url.startswith("/") or url.startswith("//"):
            return url
        # flattened "latest posts" widget pagination on the front page
        pm = re.match(r"^/wp/wp-admin/admin-ajax\.php\?paged=(\d+)$", url)
        if pm:
            return "/page/%s/" % pm.group(1)
        if url.startswith(UPLOADS_PREFIX) or url.startswith("/wp/"):
            return url
        parsed = urllib.parse.urlsplit(htmlmod.unescape(url))
        qs = urllib.parse.parse_qs(parsed.query)
        for k in ("page_id", "p"):
            if parsed.path in ("", "/") and k in qs:
                n = int(qs[k][0])
                if n in self.id_paths:
                    return self.id_paths[n] + (("#" + parsed.fragment) if parsed.fragment else "")
                self.unresolved_links.add(url)
                return url
        path = parsed.path
        dec = urllib.parse.unquote(path)
        if not dec.endswith("/") and "." not in dec.rsplit("/", 1)[-1]:
            if dec + "/" in self.known_paths or dec + "/" in PATH_ALIASES:
                dec += "/"
        dec = PATH_ALIASES.get(dec, dec)
        if dec == urllib.parse.unquote(path):
            return url  # unchanged apart from host removal; keep original escaping
        rest = url[len(path):] if url.startswith(path) else ""
        return urllib.parse.quote(dec, safe="/-_.~%") + rest

    def rewrite_links(self, h):
        # attribute values: href, src, srcset, data-*, poster, action, style url()
        def attr_sub(m):
            name, q, val = m.group(1), m.group(2), m.group(3)
            if name.lower() in ("srcset", "data-srcset"):
                parts = []
                for item in val.split(","):
                    item = item.strip()
                    if not item:
                        continue
                    bits = item.split(None, 1)
                    bits[0] = self.rewrite_url(bits[0])
                    parts.append(" ".join(bits))
                val = ", ".join(parts)
            elif name.lower() == "style":
                val = re.sub(r"url\((['\"]?)([^)'\"]+)\1\)",
                             lambda u: "url(%s%s%s)" % (u.group(1), self.rewrite_url(u.group(2)), u.group(1)), val)
            else:
                val = self.rewrite_url(val)
            return "%s=%s%s%s" % (name, q, val, q)

        h = re.sub(r'\b(href|src|srcset|data-src|data-lazy-src|data-srcset|data-orig-file|data-large-file|'
                   r'data-medium-file|poster|action|style)=(["\'])(.*?)\2', attr_sub, h, flags=re.I | re.S)
        # a link whose text is the site address itself: keep readable text instead of a bare "/"
        h = re.sub(r"(?i)>\s*https?://((?:www\.)?richmondrockets\.org)/?\s*</a>", r">\1</a>", h)
        # any remaining bare absolute internal URLs (in text)
        h = re.sub(r"(?i)https?://(?:www\.)?richmondrockets\.org(?=/)", "", h)
        # links to unpublished/deleted items (?p=N unknown, 404 on live): keep text, drop link
        for u in self.unresolved_links:
            h = re.sub(r'<a [^>]*href="%s"[^>]*>(.*?)</a>' % re.escape(u), r"\1", h, flags=re.S)
        return h

    def strip_cruft(self, h):
        h = re.sub(r"<script\b.*?</script>", "", h, flags=re.S | re.I)
        h = re.sub(r"<noscript\b.*?</noscript>", "", h, flags=re.S | re.I)
        h = re.sub(r'<input[^>]*type=["\']hidden["\'][^>]*>', "", h, flags=re.I)
        # lazy-load placeholders: restore real src/srcset
        def img_sub(m):
            tag = m.group(0)
            for real, attr in (("data-lazy-src", "src"), ("data-src", "src"),
                               ("data-lazy-srcset", "srcset"), ("data-srcset", "srcset")):
                rm = re.search(r'\s%s=(["\'])(.*?)\1' % real, tag, flags=re.S)
                if rm:
                    tag = re.sub(r'\s%s=(["\']).*?\1' % attr, "", tag, count=1, flags=re.S)
                    tag = tag.replace(rm.group(0), ' %s="%s"' % (attr, rm.group(2)))
            tag = re.sub(r'\s(data-lazyloaded|data-ll-status)=(["\']).*?\2', "", tag)
            return tag
        h = re.sub(r"<(?:img|iframe|source)\b[^>]*>", img_sub, h, flags=re.I)
        # ad-widget junk pasted from a news site: keep the inner text as a paragraph
        h = re.sub(r'<div class="widget widget-dfp[^"]*"[^>]*>\s*<div class="slot[^"]*">\s*<div id="google_ads[^"]*"[^>]*>(.*?)</div>\s*</div>\s*</div>',
                   r"<p>\1</p>", h, flags=re.S)
        # email obfuscator: drop hidden "null" span, decode harmless entities
        h = re.sub(r'<span class="oe_displaynone">null</span>', "", h)
        h = re.sub(r"&#[xX][0-9a-fA-F]+;|&#\d+;", _decode_safe_entity, h)
        # artefact saved into content as plain text, e.g. "name@nullrichmondoval.ca"
        h = re.sub(r"([\w.+-])@null(?=[A-Za-z0-9-]+\.[A-Za-z])", r"\1@", h)
        return h

    def wptabs(self, h):
        if "[wptab" not in h:
            return h
        h = re.sub(r"\[wptabtitle\](.*?)\[/wptabtitle\]", r"</p><h3>\1</h3><p>", h)
        h = re.sub(r"\[/?wptab(?:s|content)\b[^\]]*\]", "", h)
        h = re.sub(r"<p>(?:\s|<br\s*/?>)*</p>", "", h)
        return h

    # ---- galleries and image links

    def media_for(self, url):
        if not url:
            return None
        path = urllib.parse.unquote(htmlmod.unescape(url).split("#", 1)[0].split("?", 1)[0])
        return self.media_by_url.get(path) or self.media_by_url.get(path.rstrip("/") + "/")

    def big_image(self, url):
        """Lightbox target for an image or attachment page: the 'large' size (about 1024px), else the original."""
        m = self.media_for(url)
        if not m:
            return None
        return self.rewrite_url(media_size(m, "large")["source_url"])

    def galleries(self, h):
        """Turn classic [gallery] shortcode output (150px thumbnail grid) into a justified photo row
        like the live site's "Justified Image Grid" plugin: medium-size thumbnails, each linking to
        the large image, which the lightbox (src/components/Lightbox.astro) opens.

            <div class="rr-gallery">
              <figure class="rr-gallery-item" style="--w:300;--h:225">
                <a href="large.jpg"><img src="medium.jpg" width="300" height="225" alt="" loading="lazy"></a>
                <figcaption>optional caption</figcaption>
              </figure> ...
            </div>
        """
        # WordPress prints a per-gallery <style> block (float widths); the new layout replaces it.
        h = re.sub(r"<style>\s*#gallery-\d+\s*\{.*?</style>\s*", "", h, flags=re.S)

        def item(dl, n):
            img = re.search(r"<img\b[^>]*>", dl)
            if not img:
                return ""
            tag = img.group(0)
            attr = lambda name: (re.search(r'\s%s=(["\'])(.*?)\1' % name, tag, flags=re.S) or [None, None, ""])[2]
            a = re.search(r"<a\s[^>]*href=(['\"])(.*?)\1", dl)
            href = a.group(2) if a else ""
            cap = re.search(r"<dd[^>]*>(.*?)</dd>", dl, flags=re.S)
            cap = cap.group(1).strip() if cap else ""
            m = self.media_for(attr("src")) or self.media_for(href)
            if m:
                thumb = media_size(m, "medium")
                src, w, hgt = self.rewrite_url(thumb["source_url"]), thumb["width"], thumb["height"]
                big = self.rewrite_url(media_size(m, "large")["source_url"])
            else:  # not in the media snapshot: keep the thumbnail, link the biggest file we know of
                src, w, hgt = attr("src"), attr("width") or 150, attr("height") or 150
                cands = [c.strip().split() for c in attr("srcset").split(",") if c.strip()]
                cands = sorted((int(c[1].rstrip("w")), c[0]) for c in cands if len(c) == 2 and c[1].endswith("w"))
                big = href if re.search(r"\.(jpe?g|png|gif|webp)$", href, re.I) else (cands[-1][1] if cands else src)
            alt = attr("alt") or htmlmod.escape(re.sub(r"<[^>]+>", "", htmlmod.unescape(cap)).strip(), quote=True)
            label = "" if alt else ' aria-label="Photo %d"' % n
            out = ('<figure class="rr-gallery-item" style="--w:%s;--h:%s"><a href="%s"%s>'
                   '<img src="%s" width="%s" height="%s" alt="%s" loading="lazy" decoding="async" /></a>'
                   % (w, hgt, big, label, src, w, hgt, alt))
            if cap:
                out += "<figcaption>%s</figcaption>" % cap
            return out + "</figure>"

        def gallery(m):
            dls = re.findall(r"<dl class='gallery-item'>(.*?)</dl>", m.group(1), flags=re.S)
            return '<div class="rr-gallery">%s</div>' % "".join(item(dl, n) for n, dl in enumerate(dls, 1))

        h = re.sub(r"<div id='gallery-\d+' class='gallery [^']*'>(.*?)</div>", gallery, h, flags=re.S)
        # older posts put the shortcode inside its own paragraph (a <div> cannot sit in a <p>)
        return re.sub(r'<p>\s*(<div class="rr-gallery">.*?</div>)\s*</p>', r"\1", h, flags=re.S)

    def relink_attachments(self, h):
        """Links to WordPress attachment pages (/2026/03/post/photo-slug/) do not exist on the static
        site: point them at the image file instead so the lightbox can open it."""
        def sub(m):
            href = m.group(2)
            if href.startswith(UPLOADS_PREFIX) or not href.startswith("/") or href in self.known_paths:
                return m.group(0)
            big = self.big_image(href)
            return m.group(0) if not big else '<a%shref="%s"' % (m.group(1), big)
        return re.sub(r'<a(\s[^>]*?)href=["\']([^"\']*)["\']', sub, h)

    def pdf_embeds(self, h):
        """"PDF Embedder" plugin links (shown as an inline PDF viewer on the old site): embed the PDF
        with the browser's own viewer, plus a plain link (the only thing shown on phones, see content.css)."""
        def sub(m):
            href, text = m.group(1), re.sub(r"<[^>]+>", "", m.group(2)).strip()
            if len(text) < 4:  # e.g. a stray "20": use the file name instead
                text = htmlmod.escape(urllib.parse.unquote(href.rsplit("/", 1)[-1]).rsplit(".", 1)[0].replace("-", " "))
            return ('<div class="rr-pdf"><iframe src="%s" title="%s (PDF)" loading="lazy"></iframe>'
                    '<p class="rr-pdf-link"><a href="%s">%s (PDF)</a></p></div>' % (href, text, href, text))
        return re.sub(r'<div class="wp-block-pdfemb-pdf-embedder-viewer">\s*<a href="([^"]+)" class="pdfemb-viewer"[^>]*>(.*?)</a>\s*</div>',
                      sub, h, flags=re.S)

    def drop_dead_images(self, h):
        for url in DEAD_EXTERNAL_IMAGES:
            h = re.sub(r'<img\s[^>]*src="%s"[^>]*>' % re.escape(url), "", h)
        return h

    def unlink_dead(self, h):
        for prefix in DEAD_LINK_PREFIXES:
            h = re.sub(r'<a\s[^>]*href=["\']%s[^"\']*["\'][^>]*>(.*?)</a>' % re.escape(prefix), r"\1", h, flags=re.S)
        return h

    def clean(self, h, key):
        h = h or ""
        h = self.strip_cruft(h)  # removes nonce inputs before form detection is irrelevant
        h = self.replace_forms(h, key)
        h = self.wptabs(h)
        h = self.rewrite_links(h)
        h = self.galleries(h)
        h = self.relink_attachments(h)
        h = self.pdf_embeds(h)
        h = self.unlink_dead(h)
        h = self.drop_dead_images(h)
        return h.strip()


# --------------------------------------------------------------------------
# Media

def media_index(media):
    by_id = {m["id"]: m for m in media}
    return by_id


def media_url_index(media):
    """Site path of every file size and attachment page -> media item (to look up other sizes)."""
    out = {}
    for m in media:
        urls = [m["source_url"]] + [s["source_url"] for s in ((m.get("media_details") or {}).get("sizes") or {}).values()]
        for u in urls:
            out[urllib.parse.unquote(urllib.parse.urlparse(u).path)] = m
        if m.get("link"):
            out.setdefault(url_path(m["link"]), m)
    return out


def media_size(m, name):
    """{source_url, width, height} of a named WordPress size, falling back to the original file."""
    md = m.get("media_details") or {}
    s = (md.get("sizes") or {}).get(name)
    if s and s.get("source_url"):
        return s
    return {"source_url": m["source_url"], "width": md.get("width"), "height": md.get("height")}


def pick_featured(m):
    if not m:
        return None, None, None
    md = m.get("media_details") or {}
    sizes = md.get("sizes") or {}
    full = {"src": m["source_url"], "width": md.get("width"), "height": md.get("height")}
    lg = media_size(m, "large")
    large = {"src": lg["source_url"], "width": lg["width"], "height": lg["height"]}
    chosen = sizes.get("layers-square-medium")
    if not chosen:
        cands = [s for s in sizes.values() if s.get("width", 0) >= 480 and s.get("mime_type", "").startswith("image")]
        cands.sort(key=lambda s: s["width"])
        chosen = cands[0] if cands else None
    if chosen:
        img = {"src": chosen["source_url"], "width": chosen["width"], "height": chosen["height"]}
    else:
        img = dict(full)
    alt = htmlmod.unescape(m.get("alt_text") or "")
    img["alt"] = alt
    full["alt"] = alt
    large["alt"] = alt
    return img, full, large


UPLOAD_RE = re.compile(r"/wp/wp-content/uploads/[^\s\"'<>()\\,]+")


def find_uploads(text):
    out = set()
    for u in UPLOAD_RE.findall(text):
        u = htmlmod.unescape(u).split("#", 1)[0].split("?", 1)[0]
        u = urllib.parse.unquote(u)
        ext = u.rsplit(".", 1)[-1].lower() if "." in u.rsplit("/", 1)[-1] else ""
        if ext not in MEDIA_EXT:
            continue
        rel = u[len(UPLOADS_PREFIX):]
        if rel.startswith(DISALLOWED):
            continue
        out.add(u)
    return out


def local_file(path):
    return os.path.join(PUBLIC, path.lstrip("/"))


def download_one(path):
    dest = local_file(path)
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return path, "exists"
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    url = ORIGIN + urllib.parse.quote(path, safe="/-_.~")
    tmp = dest + ".part"
    res = subprocess.run(["curl", "-sS", "-L", "--max-time", "120", "-o", tmp, "-w", "%{http_code}", url],
                         capture_output=True, text=True)
    code = res.stdout.strip()
    time.sleep(0.25)  # be polite
    if res.returncode == 0 and code == "200":
        os.replace(tmp, dest)
        return path, "ok"
    if os.path.exists(tmp):
        os.remove(tmp)
    return path, "http-%s" % (code or "err:" + res.stderr.strip()[:80])


def unreferenced_uploads(needed):
    """Files under public/wp/wp-content/uploads/ that neither the imported content nor any file in
    src/ (home.ts, site.ts, components ...) refers to."""
    refs = set(needed)
    for root, _, files in os.walk(os.path.join(ROOT, "src")):
        for fn in files:
            with open(os.path.join(root, fn), encoding="utf-8", errors="replace") as f:
                refs |= find_uploads(f.read())
    base = local_file(UPLOADS_PREFIX)
    out = []
    for root, _, files in os.walk(base):
        for fn in files:
            path = UPLOADS_PREFIX + os.path.relpath(os.path.join(root, fn), base).replace(os.sep, "/")
            if path not in refs and not fn.endswith(".part"):
                out.append(path)
    return sorted(out)


# --------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-download", action="store_true", help="skip fetching media")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--prune", action="store_true",
                    help="delete files under public/wp/wp-content/uploads that nothing references any more")
    args = ap.parse_args()

    pages = load("pages.json")
    posts = load("posts-1.json")
    cats = {c["id"]: c for c in load("categories.json")}
    media = []
    i = 1
    while os.path.exists(os.path.join(API, "media-%d.json" % i)):
        media += load("media-%d.json" % i)
        i += 1
    mby = media_index(media)
    products = load("products.json")
    product_wp = {p["id"]: p for p in load("product_wp.json")}
    vopps = load("volunteer_opp.json")

    id_paths = {}
    for p in pages:
        id_paths[p["id"]] = "/" if p["id"] == 315 else url_path(p["link"])
    for p in posts:
        id_paths[p["id"]] = url_path(p["link"])
    for p in vopps:
        id_paths[p["id"]] = url_path(p["link"])
    for p in products:
        id_paths[p["id"]] = url_path(p["permalink"])
    for k, v in EXTRA_ID_PATHS.items():
        id_paths.setdefault(k, v)
    known = set(id_paths.values())
    cl = Cleaner(id_paths, known, media_url_index(media))
    T = lambda s: htmlmod.unescape(s or "").strip()

    # ---- pages
    out_pages = []
    for p in sorted(pages, key=lambda x: id_paths[x["id"]]):
        key = id_paths[p["id"]]
        rec = {"id": p["id"], "slug": urllib.parse.unquote(p["slug"]), "path": key,
               "title": T(p["title"]["rendered"]), "date": p["date"], "modified": p["modified"]}
        if p["id"] in PRIVACY_EXCLUDED:
            rec["html"] = ""
            rec["excluded"] = PRIVACY_EXCLUDED[p["id"]]
        elif p["id"] in WOO_PAGES:
            rec["html"] = cl.placeholder(key, WOO_PAGES[p["id"]])
        else:
            rec["html"] = cl.clean(p["content"]["rendered"], key)
        # The theme showed a page's featured image above its content (large size), except on the
        # front page and on full-width Elementor pages.
        if (p.get("featured_media") and p["id"] != 315 and not rec.get("excluded")
                and not (p.get("template") or "").startswith("elementor")):
            large = pick_featured(mby.get(p["featured_media"]))[2]
            if large:
                large["src"] = cl.rewrite_url(large["src"])
                rec["featuredImage"] = large
        out_pages.append(rec)

    # ---- categories used
    used = {}
    for p in posts:
        for c in p["categories"]:
            used[c] = used.get(c, 0) + 1

    # ---- posts
    out_posts = []
    for p in sorted(posts, key=lambda x: x["date"], reverse=True):
        key = id_paths[p["id"]]
        fi, ff, fl = pick_featured(mby.get(p["featured_media"])) if p["featured_media"] else (None, None, None)
        if fi:
            for img in (fi, ff, fl):
                img["src"] = cl.rewrite_url(img["src"])
        out_posts.append({
            "id": p["id"], "slug": p["slug"], "path": key, "title": T(p["title"]["rendered"]),
            "date": p["date"], "modified": p["modified"],
            "excerptHtml": cl.clean(p["excerpt"]["rendered"], key + "#excerpt"),
            "html": cl.clean(p["content"]["rendered"], key),
            "categories": [{"name": T(cats[c]["name"]), "slug": cats[c]["slug"]} for c in p["categories"] if c in cats],
            "featuredImage": fi, "featuredImageLarge": fl, "featuredImageFull": ff,
        })

    out_cats = [{"id": c, "name": T(cats[c]["name"]), "slug": cats[c]["slug"], "count": n}
                for c, n in sorted(used.items(), key=lambda t: -t[1]) if c in cats]

    # ---- products
    out_products = []
    for pr in products:
        wp = product_wp.get(pr["id"], {})
        key = id_paths[pr["id"]]
        prices = pr["prices"]
        unit = 10 ** prices.get("currency_minor_unit", 2)
        out_products.append({
            "id": pr["id"], "slug": pr["slug"], "path": key, "name": T(pr["name"]),
            "date": wp.get("date"), "modified": wp.get("modified"),
            "price": int(prices["price"]) / unit, "regularPrice": int(prices["regular_price"]) / unit,
            "currency": prices.get("currency_code"), "priceText": T(re.sub(r"<[^>]+>", "", pr.get("price_html", ""))),
            "shortDescriptionHtml": cl.clean(pr.get("short_description"), key),
            "descriptionHtml": cl.clean(pr.get("description"), key),
            "inStock": pr.get("is_in_stock"),
            "attributes": [{"name": a["name"], "options": [t["name"] for t in a.get("terms", [])]} for a in pr.get("attributes", [])],
            "images": [{"src": cl.rewrite_url(im["src"]), "thumbnail": cl.rewrite_url(im.get("thumbnail", "")),
                        "srcset": cl.rewrite_links('srcset="%s"' % im.get("srcset", ""))[8:-1],
                        "alt": T(im.get("alt"))} for im in pr.get("images", [])],
            "purchaseNote": "Online checkout is not available on the static site.",
        })

    # ---- volunteer opportunities
    out_vopps = []
    for v in vopps:
        key = id_paths[v["id"]]
        fi = pick_featured(mby.get(v.get("featured_media")))[0] if v.get("featured_media") else None
        out_vopps.append({"id": v["id"], "slug": v["slug"], "path": key, "title": T(v["title"]["rendered"]),
                          "date": v["date"], "modified": v["modified"],
                          "html": cl.clean(v["content"]["rendered"], key),
                          "featuredImage": fi})
    # "When/Where/Open spots" summary only exists in the listing on /volunteer-club/
    listing = next((p for p in pages if p["id"] == 4109), None)
    if listing:
        for v in out_vopps:
            m = re.search(r'id="post-%d".*?<div class="volunteer-opp-info">(.*?)</div>' % v["id"],
                          listing["content"]["rendered"], flags=re.S)
            if m:
                info = {}
                for k, val in re.findall(r"<strong>(.*?):</strong>\s*(.*?)</span>", m.group(1), flags=re.S):
                    info[T(k)] = T(val)
                v["when"] = info.get("When")
                v["where"] = info.get("Where")
                v["openSpots"] = info.get("Open Volunteer Spots")

    # ---- 2026-27 content corrections (CONTENT_PATCHES), before anything is written
    patches_applied = apply_content_patches(out_pages + out_posts + out_vopps)

    # ---- write
    os.makedirs(DATA_OUT, exist_ok=True)
    for name, obj in (("pages.json", out_pages), ("posts.json", out_posts), ("categories.json", out_cats),
                      ("products.json", out_products), ("volunteer-opps.json", out_vopps)):
        with open(os.path.join(DATA_OUT, name), "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, indent=1)
            f.write("\n")

    # ---- media
    blob = json.dumps([out_pages, out_posts, out_products, out_vopps], ensure_ascii=False)
    needed = find_uploads(blob)
    for fn in sorted(os.listdir(REF_HTML)):
        with open(os.path.join(REF_HTML, fn), encoding="utf-8", errors="replace") as f:
            needed |= find_uploads(re.sub(r"(?i)https?://(?:www\.)?richmondrockets\.org", "", f.read()))
    needed = sorted(needed)

    report_path = os.path.join(HERE, "last-run.json")
    prev_missing = []
    if os.path.exists(report_path):
        with open(report_path, encoding="utf-8") as f:
            prev_missing = json.load(f).get("missingMedia", [])
    results = {}
    if not args.no_download:
        todo = [p for p in needed if not (os.path.exists(local_file(p)) and os.path.getsize(local_file(p)) > 0)]
        print("media referenced: %d, to download: %d" % (len(needed), len(todo)), file=sys.stderr)
        with cf.ThreadPoolExecutor(max_workers=min(4, args.workers)) as ex:
            for n, (path, status) in enumerate(ex.map(download_one, todo), 1):
                results[path] = status
                if status != "ok":
                    print("  %s %s" % (status, path), file=sys.stderr)
                if n % 50 == 0:
                    print("  %d/%d" % (n, len(todo)), file=sys.stderr)
    missing = sorted({p for p, s in results.items() if s not in ("ok", "exists")} |
                     {p for p in prev_missing if p in needed and not os.path.exists(local_file(p))})

    # ---- validate
    problems = []
    for p in needed:
        if not os.path.exists(local_file(p)) and p not in missing:
            problems.append("not on disk: " + p)
    for name in ("pages.json", "posts.json", "categories.json", "products.json", "volunteer-opps.json"):
        with open(os.path.join(DATA_OUT, name), encoding="utf-8") as f:
            txt = f.read()
        json.loads(txt)
        for m in re.finditer(r"(?i)(?<![@\w.])(?:https?://)?(?:www\.)?richmondrockets\.org/", txt):
            ctx = txt[max(0, m.start() - 40):m.end() + 40]
            problems.append("absolute internal link in %s: ...%s..." % (name, ctx))
    total = sum(os.path.getsize(local_file(p)) for p in needed if os.path.exists(local_file(p)))

    # ---- uploads on disk that nothing uses (e.g. old thumbnail sizes after an importer change)
    unused = unreferenced_uploads(set(needed))
    unused_bytes = sum(os.path.getsize(local_file(p)) for p in unused)
    if args.prune:
        for p in unused:
            os.remove(local_file(p))
        print("pruned %d unreferenced files (%d bytes)" % (len(unused), unused_bytes), file=sys.stderr)

    report = {
        "counts": {"pages": len(out_pages), "posts": len(out_posts), "categories": len(out_cats),
                   "products": len(out_products), "volunteerOpps": len(out_vopps), "mediaReferenced": len(needed)},
        "mediaBytesOnDisk": total,
        "missingMedia": missing,
        "unreferencedUploads": {"files": len(unused), "bytes": unused_bytes, "pruned": bool(args.prune)},
        "excludedPages": {r["path"]: r["excluded"] for r in out_pages if r.get("excluded")},
        "formPlaceholders": cl.form_log,
        "contentPatches": patches_applied,
        "unresolvedIdLinks": sorted(cl.unresolved_links),
        "emptyPages": [r["path"] for r in out_pages if not r["html"] and not r.get("excluded")],
        "validationProblems": problems,
    }
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=1)
    print(json.dumps(report, ensure_ascii=False, indent=1))
    return 1 if (problems and not args.no_download) else 0


if __name__ == "__main__":
    sys.exit(main())
