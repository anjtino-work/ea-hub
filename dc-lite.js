/* Second Seat — standalone page engine.
   Reads the <x-dc> template and the <script type="text/x-dc"> logic class in this page
   and renders them with React. Supports {{holes}}, <sc-if>, <sc-for>, <helmet> and events. */
(function () {
  "use strict";
  var h = React.createElement;

  var EVENTS = {
    onclick: "onClick", onchange: "onChange", onsubmit: "onSubmit", oninput: "onInput",
    ondragstart: "onDragStart", ondragend: "onDragEnd", ondragover: "onDragOver", ondragleave: "onDragLeave", ondrop: "onDrop",
    onkeydown: "onKeyDown", onkeyup: "onKeyUp", onfocus: "onFocus", onblur: "onBlur", onmouseenter: "onMouseEnter", onmouseleave: "onMouseLeave"
  };
  var RENAME = {
    "class": "className", "for": "htmlFor", tabindex: "tabIndex", autocomplete: "autoComplete", readonly: "readOnly",
    maxlength: "maxLength", minlength: "minLength", colspan: "colSpan", rowspan: "rowSpan", spellcheck: "spellCheck",
    "clip-path": "clipPath", "clip-rule": "clipRule", "fill-rule": "fillRule", "fill-opacity": "fillOpacity",
    "stroke-width": "strokeWidth", "stroke-linecap": "strokeLinecap", "stroke-linejoin": "strokeLinejoin",
    "stroke-dasharray": "strokeDasharray", "stroke-opacity": "strokeOpacity", "stop-color": "stopColor", "xlink:href": "xlinkHref"
  };
  var VOID = { input: 1, img: 1, br: 1, hr: 1, meta: 1, link: 1, source: 1 };
  var HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/;

  function lookup(path, scope) {
    if (path === "true") return true;
    if (path === "false") return false;
    if (path === "null") return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return parseFloat(path);
    if (/^(['"]).*\1$/.test(path)) return path.slice(1, -1);
    var parts = path.split(".");
    var cur = scope;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }
  function interp(str, scope) {
    return str.replace(HOLE, function (_, p) { var v = lookup(p, scope); return v == null ? "" : String(v); });
  }
  function value(str, scope) {
    var m = WHOLE.exec(str);
    if (m) return lookup(m[1], scope);
    return str.indexOf("{{") >= 0 ? interp(str, scope) : str;
  }
  function camel(prop) {
    if (prop.indexOf("--") === 0) return prop;
    return prop.replace(/^-ms-/, "ms-").replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); });
  }
  function styleObj(str) {
    var out = {};
    var depth = 0, buf = "", parts = [];
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === ";" && depth === 0) { parts.push(buf); buf = ""; } else buf += ch;
    }
    parts.push(buf);
    parts.forEach(function (decl) {
      var k = decl.indexOf(":");
      if (k < 0) return;
      var name = decl.slice(0, k).trim(), val = decl.slice(k + 1).trim();
      if (name && val !== "") out[camel(name)] = val;
    });
    return out;
  }

  function renderNodes(nodes, scope, keyBase) {
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      var r = renderNode(nodes[i], scope, keyBase + "." + i);
      if (r == null) continue;
      if (Array.isArray(r)) Array.prototype.push.apply(out, r); else out.push(r);
    }
    return out;
  }

  function renderNode(node, scope, key) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      if (!t) return null;
      if (t.indexOf("{{") < 0) return t;
      return interp(t, scope);
    }
    if (node.nodeType !== 1) return null;
    var tag = node.localName;
    if (tag === "helmet" || tag === "script") return null;
    if (tag === "sc-if") {
      return value(node.getAttribute("value") || "", scope) ? renderNodes(node.childNodes, scope, key) : null;
    }
    if (tag === "sc-for") {
      var list = value(node.getAttribute("list") || "", scope) || [];
      var as = node.getAttribute("as") || "item";
      var res = [];
      for (var j = 0; j < list.length; j++) {
        var inner = Object.create(scope);
        inner[as] = list[j];
        inner.$index = j;
        var kids = renderNodes(node.childNodes, inner, key + "." + j);
        res.push(h(React.Fragment, { key: key + "#" + j }, kids));
      }
      return res;
    }
    if (tag === "x-select") tag = "select";
    var props = { key: key };
    var isSvg = node.namespaceURI === "http://www.w3.org/2000/svg";
    if (isSvg) tag = node.tagName;
    for (var a = 0; a < node.attributes.length; a++) {
      var at = node.attributes[a];
      var name = at.name;
      if (name.indexOf("hint-") === 0) continue;
      var v = value(at.value, scope);
      var lower = name.toLowerCase();
      if (EVENTS[lower]) { if (typeof v === "function") props[EVENTS[lower]] = v; continue; }
      if (name === "style") { props.style = styleObj(typeof v === "string" ? v : String(v || "")); continue; }
      if (lower === "value" && (tag === "input" || tag === "textarea" || tag === "select")) { props.value = v == null ? "" : v; continue; }
      if (lower === "checked") { props.checked = v === true || v === "true" || v === "checked" || v === ""; continue; }
      if (RENAME[lower]) { props[RENAME[lower]] = v; continue; }
      props[name] = v;
    }
    if (tag === "input" && props.value !== undefined && !props.onChange) props.readOnly = true;
    if (tag === "textarea") return h(tag, props);
    if (VOID[tag]) return h(tag, props);
    var children = renderNodes(node.childNodes, scope, key);
    return h.apply(null, [tag, props].concat(children));
  }

  function boot() {
    var tpl = document.getElementById("x-dc");
    var root = tpl ? tpl.content : document.querySelector("x-dc");
    var script = document.querySelector('script[type="text/x-dc"]');
    if (!root || !script) return;
    var helmet = root.querySelector("helmet");
    if (helmet) {
      Array.prototype.slice.call(helmet.children).forEach(function (el) {
        var copy;
        if (el.localName === "style") { copy = document.createElement("style"); copy.textContent = el.textContent; }
        else if (el.localName === "link") { copy = document.createElement("link"); Array.prototype.forEach.call(el.attributes, function (x) { copy.setAttribute(x.name, x.value); }); }
        if (copy) document.head.appendChild(copy);
      });
    }
    var templateNodes = Array.prototype.slice.call(root.childNodes).filter(function (n) { return !(n.nodeType === 1 && n.localName === "helmet"); });
    var mount = document.createElement("div");
    mount.id = "app";
    var anchor = tpl || root;
    anchor.parentNode.insertBefore(mount, anchor);
    if (!tpl) anchor.parentNode.removeChild(anchor);

    var DCLogic = function (props) { React.Component.call(this, props); };
    DCLogic.prototype = Object.create(React.Component.prototype);
    DCLogic.prototype.constructor = DCLogic;
    DCLogic.prototype.render = function () {
      var vals = this.renderVals ? this.renderVals() : {};
      var kids = renderNodes(templateNodes, vals, "r");
      return h.apply(null, [React.Fragment, null].concat(kids));
    };
    Object.setPrototypeOf(DCLogic, React.Component);

    var Component = new Function("DCLogic", "React", script.textContent + "\nreturn Component;")(DCLogic, React);
    var defaults = {};
    try {
      var dp = JSON.parse(script.getAttribute("data-props") || "{}");
      Object.keys(dp).forEach(function (k) { if (k[0] !== "$" && dp[k] && "default" in dp[k]) defaults[k] = dp[k]["default"]; });
    } catch (e) {}
    ReactDOM.createRoot(mount).render(h(Component, defaults));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
