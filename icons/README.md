# Icons Setup

This extension requires icon files in the `icons` folder. Please add the following icon files:

- `icon16.png` (16x16 pixels)
- `icon32.png` (32x32 pixels)
- `icon48.png` (48x48 pixels)
- `icon128.png` (128x128 pixels)

## Option 1: Create Simple Placeholder Icons

You can create simple colored squares using any image editor:
- Create a blue square with white text "GF" for each size

## Option 2: Use Online Icon Generators

Visit websites like:
- https://www.favicon-generator.org/
- https://realfavicongenerator.net/

## Option 3: Use ImageMagick (Command Line)

```bash
convert -size 16x16 xc:#4285f4 -pointsize 10 -fill white -gravity center -annotate +0+0 "GF" icons/icon16.png
convert -size 32x32 xc:#4285f4 -pointsize 16 -fill white -gravity center -annotate +0+0 "GF" icons/icon32.png
convert -size 48x48 xc:#4285f4 -pointsize 24 -fill white -gravity center -annotate +0+0 "GF" icons/icon48.png
convert -size 128x128 xc:#4285f4 -pointsize 64 -fill white -gravity center -annotate +0+0 "GF" icons/icon128.png
```

## Important

The extension will NOT load in Chrome without these icon files present in the `icons` folder.