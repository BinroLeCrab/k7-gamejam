import gsap from 'gsap';

export default class TransitionObject {
    transitionElem: HTMLDivElement | null;

    constructor() {
        this.transitionElem = document.querySelector('#transition')!;
        this.transitionElem.style.opacity = '0';
    }

    transitionIn(cb?: () => void) {
        gsap.to(this.transitionElem, {
            opacity: 1,
            onComplete: cb,
        });
    }
    transitionOut(cb?: () => void) {
        gsap.to(this.transitionElem, {
            opacity: 0,
            onComplete: cb,
        });
    }
}
