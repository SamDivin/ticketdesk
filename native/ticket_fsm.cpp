#include <iostream>
#include <string>
#include <cassert>
static bool allowed(const std::string& from,const std::string& to){
 if(from=="OPEN")return to=="WAITING_CUSTOMER"||to=="RESOLVED";
 if(from=="WAITING_CUSTOMER")return to=="OPEN"||to=="RESOLVED";
 if(from=="RESOLVED")return to=="OPEN";
 return false;
}
int main(int argc,char**argv){
 if(argc==2&&std::string(argv[1])=="--self-test"){
  const std::string states[]={"OPEN","WAITING_CUSTOMER","RESOLVED"};
  const bool matrix[3][3]={{false,true,true},{true,false,true},{true,false,false}};
  for(int i=0;i<3;i++)for(int j=0;j<3;j++)assert(allowed(states[i],states[j])==matrix[i][j]);
