const fs = require('fs')
const path = require('path')

const packageName = '@electricbookworks/core-media-modules'
const localManifest = path.resolve(__dirname, '../../../../package.json')
// The installer copies _tools into the consumer, but the fonts stay in the package.
const packageRoot = path.dirname(fs.existsSync(localManifest) && require(localManifest).name === packageName
  ? localManifest
  : require.resolve(`${packageName}/package.json`))

const asapStyle = [
  ['Regular', 400, 'normal'],
  ['Italic', 400, 'italic'],
  ['Medium', 500, 'normal'],
  ['MediumItalic', 500, 'italic']
].map(function ([face, weight, style]) {
  const font = fs.readFileSync(path.join(packageRoot, 'fonts', 'asap', `Asap-${face}.woff2`), 'base64')
  return `@font-face{font-family:Asap;font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${font}) format('woff2');}`
}).join('\n')

// This function makes fonts display correctly, by doing three things:
// - embedding Asap so SVGs can load it when used as images (except for EPUB)
// - replacing 'Asap-Medium' with 'Asap', font-weight 500
// - replacing 'Asap-Regular' with 'Asap'

function svgFonts (xml, outputFormat) {
  if (outputFormat !== 'epub') {
    const defs = xml.svg.defs || []
    defs[0] = defs[0] || {}
    const styles = defs[0].style || []
    if (!styles.includes(asapStyle)) {
      styles.push(asapStyle)
    }
    defs[0].style = styles
    xml.svg.defs = defs
  }

  // Initialise a list of text elements
  const svgTextElements = []

  // Add text elements in g elements recursively
  // and also add text elements directly in the SVG.
  function addGText (element) {
    const gElements = element.g
    if (!gElements) {
      return
    }

    gElements.forEach(function (g) {
      const gTextElements = g.text
      if (gTextElements) {
        gTextElements.forEach(function (gTextElement) {
          svgTextElements.push(gTextElement)
        })
      }

      // If g contains another g, recur
      if (g.g) {
        addGText(g)
      }
    })
  }

  addGText(xml.svg)

  // Also add text elements directly in the svg element
  if (xml.svg.text) {
    xml.svg.text.forEach(function (textElement) {
      svgTextElements.push(textElement)
    })
  }

  svgTextElements.forEach(function (element) {
    if (!element.$ || !element.$.style) {
      return
    }
    let styleString = element.$.style
    // Replace Asap font variant names with 'Asap'. SVGO minifies fonts like:
    // font-family:Asap-Regular,Asap or font-family:'Asap-Medium',sans-serif
    // Match the font name and any following comma and spaces, but stop at the next property.
    styleString = styleString.replace(/font-family:\s*['"]?Asap-Regular['"]?\s*,?\s*Asap\b/g, "font-family:'Asap'")
    styleString = styleString.replace(/font-family:\s*['"]?Asap-Medium['"]?\s*,?\s*Asap\b/g, "font-family:'Asap';font-weight:500")
    element.$.style = styleString
  })

  return xml
}

exports.svgFonts = svgFonts
