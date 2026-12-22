.PHONY: all graphics sound rom test clean
TASS ?= 64tass
export TASS
all: rom

graphics:
	node tools/pack-fighters.cjs
	node tools/graphics.cjs
	node tools/studio.cjs

sound:
	node tools/sound.cjs

rom: graphics sound
	node tools/rom.cjs

test:
	node tools/rom.cjs --test

clean:
	rm -rf build
