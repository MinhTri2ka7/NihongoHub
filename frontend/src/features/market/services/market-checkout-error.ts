export type CheckoutError = {
  message: string;
  action?: "top-up" | "login" | "purchases";
  refreshCatalog?: boolean;
};
export function marketCheckoutError(error: unknown): CheckoutError {
  const response = (
    error as { response?: { status?: number; data?: { code?: unknown } } }
  )?.response;
  const code = response?.data?.code;
  if (code === "WALLET_INSUFFICIENT_BALANCE")
    return {
      message: "Số dư ví không đủ để thanh toán đơn hàng này.",
      action: "top-up",
    };
  if (code === "MARKET_OUT_OF_STOCK")
    return {
      message: "Tồn kho vừa thay đổi. Hãy kiểm tra số lượng rồi thử lại.",
      refreshCatalog: true,
    };
  if (code === "MARKET_CHECKOUT_DUPLICATE")
    return {
      message:
        "Yêu cầu này đã được gửi gần đây. Hãy kiểm tra tủ sách trước khi thử lại.",
      action: "purchases",
    };
  if (response?.status === 401)
    return {
      message: "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.",
      action: "login",
    };
  if (response?.status === 400 || code === "CONFLICT")
    return {
      message:
        "Giá hoặc thông tin sản phẩm đã thay đổi. Hãy kiểm tra lại giỏ hàng.",
      refreshCatalog: true,
    };
  if (response?.status === 503)
    return {
      message:
        "Dịch vụ thanh toán tạm thời chưa sẵn sàng. Vui lòng thử lại sau.",
    };
  return {
    message:
      "Chưa xác nhận được kết quả. Hãy kiểm tra tủ sách trước khi thử lại.",
    action: "purchases",
  };
}
