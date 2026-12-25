package com.tazatokri.order;

/** What the customer wants when a vegetable is not there while packing. */
public enum IfUnavailable {
	/** Leave it out and do not charge it. This is what the shop always did. */
	REMOVE,
	/** Ask the customer first. */
	CALL,
	/** Pack something similar, never for more money. */
	REPLACE
}
