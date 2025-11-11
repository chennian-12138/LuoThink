/*
 * ATTENTION: An "eval-source-map" devtool has been used.
 * This devtool is neither made for production nor for readable output files.
 * It uses "eval()" calls to create a separate source file with attached SourceMaps in the browser devtools.
 * If you are trying to read the output file, select a different devtool (https://webpack.js.org/configuration/devtool/)
 * or disable the default devtool with "devtool: false".
 * If you are looking for production-ready output files, see mode: "production" (https://webpack.js.org/configuration/mode/).
 */
exports.id = "vendor-chunks/prefix-style";
exports.ids = ["vendor-chunks/prefix-style"];
exports.modules = {

/***/ "(ssr)/./node_modules/prefix-style/index.js":
/*!********************************************!*\
  !*** ./node_modules/prefix-style/index.js ***!
  \********************************************/
/***/ ((module) => {

eval("var div = null\nvar prefixes = [ 'Webkit', 'Moz', 'O', 'ms' ]\n\nmodule.exports = function prefixStyle (prop) {\n  // re-use a dummy div\n  if (!div) {\n    div = document.createElement('div')\n  }\n\n  var style = div.style\n\n  // prop exists without prefix\n  if (prop in style) {\n    return prop\n  }\n\n  // borderRadius -> BorderRadius\n  var titleCase = prop.charAt(0).toUpperCase() + prop.slice(1)\n\n  // find the vendor-prefixed prop\n  for (var i = prefixes.length; i >= 0; i--) {\n    var name = prefixes[i] + titleCase\n    // e.g. WebkitBorderRadius or webkitBorderRadius\n    if (name in style) {\n      return name\n    }\n  }\n\n  return false\n}\n//# sourceURL=[module]\n//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiKHNzcikvLi9ub2RlX21vZHVsZXMvcHJlZml4LXN0eWxlL2luZGV4LmpzIiwibWFwcGluZ3MiOiJBQUFBO0FBQ0E7O0FBRUE7QUFDQTtBQUNBO0FBQ0E7QUFDQTs7QUFFQTs7QUFFQTtBQUNBO0FBQ0E7QUFDQTs7QUFFQTtBQUNBOztBQUVBO0FBQ0EsZ0NBQWdDLFFBQVE7QUFDeEM7QUFDQTtBQUNBO0FBQ0E7QUFDQTtBQUNBOztBQUVBO0FBQ0EiLCJzb3VyY2VzIjpbIi9ob21lL2NoZW5uaWFuL215UHJvamVjdHMvTHVvVGhpbmtfVjIuMC9mcm9udGVuZC9ub2RlX21vZHVsZXMvcHJlZml4LXN0eWxlL2luZGV4LmpzIl0sInNvdXJjZXNDb250ZW50IjpbInZhciBkaXYgPSBudWxsXG52YXIgcHJlZml4ZXMgPSBbICdXZWJraXQnLCAnTW96JywgJ08nLCAnbXMnIF1cblxubW9kdWxlLmV4cG9ydHMgPSBmdW5jdGlvbiBwcmVmaXhTdHlsZSAocHJvcCkge1xuICAvLyByZS11c2UgYSBkdW1teSBkaXZcbiAgaWYgKCFkaXYpIHtcbiAgICBkaXYgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKVxuICB9XG5cbiAgdmFyIHN0eWxlID0gZGl2LnN0eWxlXG5cbiAgLy8gcHJvcCBleGlzdHMgd2l0aG91dCBwcmVmaXhcbiAgaWYgKHByb3AgaW4gc3R5bGUpIHtcbiAgICByZXR1cm4gcHJvcFxuICB9XG5cbiAgLy8gYm9yZGVyUmFkaXVzIC0+IEJvcmRlclJhZGl1c1xuICB2YXIgdGl0bGVDYXNlID0gcHJvcC5jaGFyQXQoMCkudG9VcHBlckNhc2UoKSArIHByb3Auc2xpY2UoMSlcblxuICAvLyBmaW5kIHRoZSB2ZW5kb3ItcHJlZml4ZWQgcHJvcFxuICBmb3IgKHZhciBpID0gcHJlZml4ZXMubGVuZ3RoOyBpID49IDA7IGktLSkge1xuICAgIHZhciBuYW1lID0gcHJlZml4ZXNbaV0gKyB0aXRsZUNhc2VcbiAgICAvLyBlLmcuIFdlYmtpdEJvcmRlclJhZGl1cyBvciB3ZWJraXRCb3JkZXJSYWRpdXNcbiAgICBpZiAobmFtZSBpbiBzdHlsZSkge1xuICAgICAgcmV0dXJuIG5hbWVcbiAgICB9XG4gIH1cblxuICByZXR1cm4gZmFsc2Vcbn1cbiJdLCJuYW1lcyI6W10sImlnbm9yZUxpc3QiOlswXSwic291cmNlUm9vdCI6IiJ9\n//# sourceURL=webpack-internal:///(ssr)/./node_modules/prefix-style/index.js\n");

/***/ })

};
;