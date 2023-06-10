#include <iostream>
#include <string>
#include <cassert>
static bool allowed(const std::string& from,const std::string& to){
 if(from=="OPEN")return to=="WAITING_CUSTOMER"||to=="RESOLVED";
 if(from=="WAITING_CUSTOMER")return to=="OPEN"||to=="RESOLVED";
 if(from=="RESOLVED")return to=="OPEN";
 return false;
}
