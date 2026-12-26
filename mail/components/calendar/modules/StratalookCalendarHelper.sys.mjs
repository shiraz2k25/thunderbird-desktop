/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, you can obtain one at http://mozilla.org/MPL/2.0/. */

/**
 * Stratalook Calendar Helper
 *
 * Observes calendar manager and calendar item events for the Calendar area.
 * This module does not modify calendar storage or any core C++ files.
 *
 * Uses only the existing calendar API (cal.manager, calICalendarManagerObserver
 * and calIObserver). Calendar data comes from Thunderbird's own providers,
 * such as Google Calendar and Microsoft Outlook calendars added as network
 * calendars, and local calendars.
 */

import { cal } from "resource:///modules/calendar/calUtils.sys.mjs";

/**
 * Observer for calendar list and item changes.
 */
const StratalookCalendarObserver = {
  QueryInterface: ChromeUtils.generateQI([
    "calICalendarManagerObserver",
    "calIObserver",
  ]),

  _isObserving: false,

  ensureInitialized() {
    if (this._isObserving) {
      return;
    }
    cal.manager.addObserver(this);
    cal.manager.addCalendarObserver(this);
    this._isObserving = true;
  },

  shutdown() {
    if (!this._isObserving) {
      return;
    }
    cal.manager.removeObserver(this);
    cal.manager.removeCalendarObserver(this);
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
   */
  init() {
    StratalookCalendarObserver.ensureInitialized();
    console.info("StratalookCalendarHelper: calendar ready");
  },

  /**
   * Called when the list of calendars changes.
   *
   * @param {string} reason - What changed (registered, deleting, ...).
   * @param {calICalendar} [calendar]
   */
  onCalendarChanged(reason, calendar) {
    console.info(
      "StratalookCalendarHelper: calendar",
      reason,
      calendar?.name || calendar?.id || ""
    );
  },

  /**
   * Called when an event or task is added, changed or removed.
   *
   * @param {string} reason - added, modified or deleted.
   * @param {calIItemBase} item
   */
  onCalendarItemChanged(reason, item) {
    console.info(
      "StratalookCalendarHelper: item",
      reason,
      item?.title || item?.id || ""
    );
  },

  /**
   * Get a summary of all calendars known to the calendar manager.
   *
   * @returns {Array<{id: string, name: string, type: string, color: string,
   *   enabled: boolean, readOnly: boolean}>}
   */
  getCalendarSummary() {
    return cal.manager.getCalendars().map(calendar => ({
      id: calendar.id,
      name: calendar.name,
      type: calendar.type,
      color: calendar.getProperty("color") || "",
      enabled: !calendar.getProperty("disabled"),
      readOnly: calendar.readOnly,
    }));
  },

  /**
   * Shutdown the helper and clean up observers.
   */
  shutdown() {
    StratalookCalendarObserver.shutdown();
  },
};
