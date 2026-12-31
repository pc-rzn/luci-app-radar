include $(TOPDIR)/rules.mk

LUCI_TITLE:=Wi-Fi Radar - AP visualization and auto-channel control
LUCI_DESCRIPTION:=Scans nearby APs, plots them on a pseudo-radar with distance in meters \
 estimated from RSSI, and controls the auto-channel cron job.
LUCI_DEPENDS:=+luci +iw +jsonfilter
LUCI_PKGARCH:=all

PKG_LICENSE:=GPL-2.0
PKG_MAINTAINER:=Dmitry Gold <mail@pc-rzn.ru>
PKG_RELEASE:=2

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
