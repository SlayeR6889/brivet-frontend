import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.brivet.fieldforce",
  appName: "Brivet",
  webDir: "out",
  server: {
    androidScheme: "https",
  },
  plugins: {
    Geolocation: {
      // Android runtime permissions are requested explicitly before reading GPS.
    },
  },
};

export default config;
