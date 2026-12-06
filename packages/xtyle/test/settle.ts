interface HappyDomWindow {
	happyDOM: { waitUntilComplete(): Promise<void> };
}

export function settle(): Promise<void> {
	return (window as unknown as HappyDomWindow).happyDOM.waitUntilComplete();
}
