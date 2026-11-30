#!/usr/bin/env bash
# Downloads textures into public/textures:
# - Solar System Scope (CC BY 4.0, https://www.solarsystemscope.com/textures/)
# - three.js examples (MIT): Earth specular + normal maps
# - NASA 3D Resources (public domain): moon maps
set -euo pipefail
dir="$(dirname "$0")/../public/textures"
mkdir -p "$dir"
# download <file> <url>: skips files that are already there
download() {
  if [[ ! -s "$dir/$1" ]]; then
    curl -fsSL -o "$dir/$1" "$2"
  fi
}

for file in 2k_sun.jpg 2k_mercury.jpg 2k_venus_atmosphere.jpg 2k_earth_daymap.jpg 2k_earth_nightmap.jpg 2k_earth_clouds.jpg \
  2k_moon.jpg 2k_mars.jpg 2k_jupiter.jpg 2k_saturn.jpg 2k_saturn_ring_alpha.png 2k_uranus.jpg 2k_neptune.jpg \
  2k_ceres_fictional.jpg 8k_stars_milky_way.jpg; do
  download "$file" "https://www.solarsystemscope.com/textures/download/$file"
done

for file in earth_specular_2048.jpg earth_normal_2048.jpg; do
  download "$file" "https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/textures/planets/$file"
done

# nasa <planet> <moon>: NASA 3D Resources moon map
nasa() {
  download "$2.jpg" "https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/image/$1---$2/${1^}%20-%20${2^}.jpg"
}
nasa_moons() {
  local planet="$1"
  shift
  for moon in "$@"; do
    nasa "$planet" "$moon"
  done
}
nasa_moons mars phobos deimos
download io.jpg "https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/image/jupiter---io-(b)/Jupiter%20-%20Io%20(B).jpg"
nasa_moons jupiter europa ganymede callisto
nasa_moons saturn mimas enceladus tethys dione rhea iapetus
nasa_moons uranus miranda ariel umbriel titania oberon
nasa neptune triton
download pluto.jpg "https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/image/pluto/Pluto.jpg"
nasa pluto charon

# Star catalogue: HYG database (CC BY-SA 4.0) → public/stars.json
if [[ ! -s "$dir/../stars.json" ]]; then
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/hyg.csv.gz" https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v40.csv.gz
  node "$(dirname "$0")/build-stars.mjs" "$tmp/hyg.csv.gz"
  rm -rf "$tmp"
fi

# Asteroid catalogue: JPL SBDB → public/asteroids.json
if [[ ! -s "$dir/../asteroids.json" ]]; then
  node "$(dirname "$0")/build-asteroids.mjs"
fi

echo "textures in $dir"
