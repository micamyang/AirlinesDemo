// 서비스/FAQ 페이지
import { renderTopbar, mountChatWidget, trackPageView } from "./common.js";

await renderTopbar("/service.html");
mountChatWidget();
trackPageView("service");
