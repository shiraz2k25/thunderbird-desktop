/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

"use strict";

/* global gSpacesToolbar */

/**
 * Stratalook window shell: keeps the current area name in the top bar in sync
 * with the app rail, and connects the account avatar button to the Account
 * Hub.
 */
(function stratalookShell() {
  const AREA_NAMES = {
    mail: "Mail",
    calendar: "Calendar",
    addressbook: "Contacts",
    tasks: "Tasks",
    chat: "Chat",
    settings: "Settings",
  };

  /**
   * Set the area name shown in the top bar.
   *
   * @param {string} [spaceName] - Name of the active space, or nothing when
   *   the active tab is not in a space.
   */
  function setArea(spaceName) {
    const areaLabel = document.getElementById("stratalookAreaName");
    if (!areaLabel) {
      return;
    }
    areaLabel.textContent = AREA_NAMES[spaceName] || "Home";
  }

  /**
   * Wire up the top bar.
   *
   * @returns {boolean} True when the top bar is present and ready.
   */
  function init() {
    if (!document.getElementById("stratalookTopBarTitle")) {
      return false;
    }

    const currentSpace = globalThis.gSpacesToolbar?.currentSpace?.name;
    setArea(currentSpace || "mail");

    document
      .getElementById("spacesToolbar")
      ?.addEventListener("spacechange", event => {
        setArea(event.detail?.name);
      });

    document
      .getElementById("stratalookAccountButton")
      ?.addEventListener("click", () => {
        if (typeof window.openAccountHub === "function") {
          window.openAccountHub();
        }
      });

    return true;
  }

  if (!init()) {
    window.addEventListener("load", init, { once: true });
  }
})();
