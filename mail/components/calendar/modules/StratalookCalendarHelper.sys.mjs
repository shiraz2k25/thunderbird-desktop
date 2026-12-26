/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, you can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * Stratalook Calendar Helper
 *
 * Hooks into calendar startup and calendar manager events to provide
 * Stratalook-specific calendar initialization for the Calendar area.
 * This module does not modify any core C++ files.
 *
 * Uses only the existing calendar API (cal.manager, calICalendarManagerObserver
 * and calIObserver). Calendar data comes from Thunderbird's own providers,
 * such as Google Calendar and Microsoft Outlook calendars added as network
 * calendars, and local calendars.
 */

import { cal } from "resource:///modules/calendar/calUtils.sys.mjs";

/**
 * Observer for calendar list and item changes.
 * Does not modify calendar storage; it only observes notifications.
 */
const StratalookCalendarObserver = {
  QueryInterface: ChromeUtils.generateQI([
    "calICalendarManagerObserver",
    "calIObserver",
  ]),

  _isObserving: false,

  /**
   * Start observing calendar manager and calendar item events.
   */
  ensureInitialized() {
    if (this._isObserving) {
      return;
    }
    cal.manager.addObserver(this);
    cal.manager.addCalendarObserver(this);
    this._isObserving = true;
  },

  /**
   * Stop observing calendar manager and calendar item events.
   */
  shutdown() {
    if (!this._isObserving) {
      return;
    }
    try {
      cal.manager.removeObserver(this);
    } catch (ex) {
      // Observer may not have been registered.
    }
    try {
      cal.manager.removeCalendarObserver(this);
    } catch (ex) {
      // Observer may not have been registered.
    }
    this._isObserving = false;
  },

  // calICalendarManagerObserver methods

  onCalendarRegistered(calendar) {
    StratalookCalendarHelper.onCalendarChanged("registered", calendar);
  },

  onCalendarUnregistering(calendar) {
    StratalookCalendarHelper.onCalendarChanged("unregistering", calendar);
  },

  onCalendarDeleting(calendar) {
    StratalookCalendarHelper.onCalendarChanged("deleting", calendar);
  },

  onCalendarOrderChanged() {
    StratalookCalendarHelper.onCalendarChanged("order-changed");
  },

  // calIObserver methods

  onStartBatch() {},
  onEndBatch() {},
  onLoad() {},

  onAddItem(item) {
    StratalookCalendarHelper.onCalendarItemChanged("added", item);
  },

  onModifyItem(item) {
    StratalookCalendarHelper.onCalendarItemChanged("modified", item);
  },

  onDeleteItem(item) {
    StratalookCalendarHelper.onCalendarItemChanged("deleted", item);
  },

  onError(calendar, errNo, message) {
    console.warn(
      "StratalookCalendarHelper: calendar error:",
      calendar?.name,
      errNo,
      message
    );
  },

  onPropertyChanged(calendar, name) {
    if (name == "disabled" || name == "color") {
      StratalookCalendarHelper.onCalendarChanged("property-changed", calendar);
    }
  },

  onPropertyDeleting(calendar, name) {
    if (name == "disabled" || name == "color") {
      StratalookCalendarHelper.onCalendarChanged("property-deleted", calendar);
    }
  },
};

/**
 * Stratalook Calendar Helper public API.
 */
export const StratalookCalendarHelper = {
  /**
   * Initialize the helper. Call this when the calendar chrome window loads.
   *
   * @param {Window} [window] - The messenger window with calendar support.
   */
  init(window) {
    StratalookCalendarObserver.ensureInitialized();

    if (window) {
      this.onCalendarReady(window);

      // Handle unload for cleanup.
      window.addEventListener("unload", () => {
        StratalookCalendarObserver.shutdown();
      });
    }
  },

  /**
   * Called when the calendar component is ready in a window.
   *
   * @param {Window} window
   */
  onCalendarReady(window) {
    console.info("StratalookCalendarHelper: calendar ready");

    // Hook point: Stratalook-specific setup for calendar views (Day, Week,
    // Month, Agenda), the mini month and the calendar list. Thunderbird's
    // built-in calendar UI handles these screens.
    this.getCalendarSummary();
  },

  /**
   * Cached summary of all known calendars. Refreshed when the calendar list
   * changes so K3 (calendar settings) and other callers can read it cheaply.
   */
  _calendarSummary: null,

  /**
   * Called when the list of calendars changes.
   *
   * @param {string} reason - What changed (registered, deleting, ...).
   * @param {calICalendar} [calendar]
   */
  onCalendarChanged(reason, calendar) {
    // Refresh the cached summary so K3 (calendar settings) reflects the
    // current list of calendars, colors and enabled state.
    this.refreshCalendarSummary();

    if (calendar) {
      console.info(
        "StratalookCalendarHelper: calendar",
        reason,
        calendar.name || calendar.id
      );
    } else {
      console.info("StratalookCalendarHelper: calendar list", reason);
    }
  },

  /**
   * Called when an event or task is added, changed or removed.
   *
   * @param {string} reason - added, modified or deleted.
   * @param {calIItemBase} item
   */
  onCalendarItemChanged(reason, item) {
    // Hook point: Stratalook-specific handling of event edits. Changes are
    // written to the provider by Thunderbird's calendar provider code.
    // Keep a lightweight log for debugging the K1/K2 flows.
    try {
      console.info(
        "StratalookCalendarHelper: item",
        reason,
        item?.title || item?.id || ""
      );
    } catch (ex) {
      // Item may not expose title/id; ignore.
    }
  },

  /**
   * Refresh the cached calendar summary from the calendar manager.
   *
   * @returns {Array<{id: string, name: string, type: string, color: string,
   *   enabled: boolean, readOnly: boolean}>}
   */
  refreshCalendarSummary() {
    const result = [];
    try {
      for (const calendar of cal.manager.getCalendars()) {
        result.push({
          id: calendar.id,
          name: calendar.name,
          type: calendar.type,
          color: calendar.getProperty("color") || "",
          enabled: !calendar.getProperty("disabled"),
          readOnly: calendar.readOnly,
        });
      }
    } catch (ex) {
      console.warn("StratalookCalendarHelper: failed to refresh summary:", ex);
    }
    this._calendarSummary = result;
    return result;
  },

  /**
   * Get a summary of all calendars known to the calendar manager.
   * Uses the cached summary when available.
   *
   * @returns {Array<{id: string, name: string, type: string, color: string,
   *   enabled: boolean, readOnly: boolean}>}
   */
  getCalendarSummary() {
    if (this._calendarSummary) {
      return this._calendarSummary;
    }
    return this.refreshCalendarSummary();
  },

  /**
   * Shutdown the helper and clean up observers.
   */
  shutdown() {
    StratalookCalendarObserver.shutdown();
  },
};

// The observer is initialized explicitly via StratalookCalendarHelper.init()
// when the calendar component loads. Keeping initialization out of module load
// avoids side effects on import.
