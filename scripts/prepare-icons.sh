#!/bin/bash

# Script to prepare icons for Electron app (macOS .icns and Windows .ico)

ICON_DIR="src/assets/icons"

echo "Preparing icons for Electron app..."

# Check if we're on macOS (for iconutil command)
if [[ "$OSTYPE" == "darwin"* ]]; then
    echo "Creating macOS .icns file..."
    
    # Create iconset directory
    mkdir -p "$ICON_DIR/icon.iconset"
    
    # Copy and rename files for macOS iconset
    # macOS requires specific naming convention
    cp "$ICON_DIR/icon-16x16.png" "$ICON_DIR/icon.iconset/icon_16x16.png"
    cp "$ICON_DIR/icon-32x32.png" "$ICON_DIR/icon.iconset/icon_16x16@2x.png"
    cp "$ICON_DIR/icon-32x32.png" "$ICON_DIR/icon.iconset/icon_32x32.png"
    cp "$ICON_DIR/icon-64x64.png" "$ICON_DIR/icon.iconset/icon_32x32@2x.png"
    cp "$ICON_DIR/icon-128x128.png" "$ICON_DIR/icon.iconset/icon_128x128.png"
    cp "$ICON_DIR/icon-256x256.png" "$ICON_DIR/icon.iconset/icon_128x128@2x.png"
    cp "$ICON_DIR/icon-256x256.png" "$ICON_DIR/icon.iconset/icon_256x256.png"
    cp "$ICON_DIR/icon-512x512.png" "$ICON_DIR/icon.iconset/icon_256x256@2x.png"
    cp "$ICON_DIR/icon-512x512.png" "$ICON_DIR/icon.iconset/icon_512x512.png"
    cp "$ICON_DIR/icon-1024x1024.png" "$ICON_DIR/icon.iconset/icon_512x512@2x.png"
    
    # Generate .icns file
    iconutil -c icns "$ICON_DIR/icon.iconset" -o "$ICON_DIR/icon.icns"
    
    # Clean up iconset directory
    rm -rf "$ICON_DIR/icon.iconset"
    
    echo "✅ Created icon.icns for macOS"
else
    echo "⚠️  Skipping .icns creation (requires macOS)"
fi

# Create Windows .ico file using ImageMagick (if available)
if command -v convert &> /dev/null; then
    echo "Creating Windows .ico file..."
    
    convert "$ICON_DIR/icon-16x16.png" \
            "$ICON_DIR/icon-32x32.png" \
            "$ICON_DIR/icon-64x64.png" \
            "$ICON_DIR/icon-128x128.png" \
            "$ICON_DIR/icon-256x256.png" \
            "$ICON_DIR/icon.ico"
    
    echo "✅ Created icon.ico for Windows"
else
    echo "⚠️  ImageMagick not found. To create Windows .ico file, install ImageMagick:"
    echo "    brew install imagemagick"
fi

echo ""
echo "Icon preparation complete!"
echo "Files created:"
[[ -f "$ICON_DIR/icon.icns" ]] && echo "  - $ICON_DIR/icon.icns (macOS)"
[[ -f "$ICON_DIR/icon.ico" ]] && echo "  - $ICON_DIR/icon.ico (Windows)"