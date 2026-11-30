float roughnessFactor = mix(1.0, 0.4, texture2D(roughnessMap, vRoughnessMapUv).g); // land 1.0, ocean 0.4
