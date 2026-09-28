import React from "react";
import { ANDROID_BETA_URL, NEW_TAB } from "@/lib/betaLinks";

type AndroidBetaProps = {
  /** Classes for the link, once there is an Android beta. */
  linkClassName?: string;
  /** Classes for the "coming soon" note until then. */
  noteClassName?: string;
};

/** Sits next to every "Get the iOS beta": a link when the Android beta exists, plain text until it does. */
const AndroidBeta: React.FC<AndroidBetaProps> = ({ linkClassName, noteClassName }) =>
  ANDROID_BETA_URL ? (
    <a href={ANDROID_BETA_URL} {...NEW_TAB} className={linkClassName}>
      Get the Android beta
    </a>
  ) : (
    <span className={noteClassName}>Android beta coming soon</span>
  );

export default AndroidBeta;
